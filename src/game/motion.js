// A low-resolution camera fixed to the flight area. The rendered butterfly and
// the surrounding, stationary amber highlights compete for the same hue range.
const flightCenter = props[5].slice(0, 2),
  wingSpan = props[5][2];
const flightAt = ([x, y]) => [
  flightCenter[0] + x * wingSpan,
  flightCenter[1] + y * wingSpan,
];
function createTracker() {
  const W = 224,
    H = 128,
    N = W * H;
  const sensor = surface(W, H).getContext("2d", { willReadFrequently: true }),
    marked = new Uint8Array(N),
    queue = new Int32Array(N);
  let previousPixels,
    points = [],
    sampled = -1;
  function track(t) {
    if (t - sampled < 1 / 30) return points;
    sampled = t;
    const transform = g.getTransform(),
      d = transform.a;
    sensor.clearRect(0, 0, W, H);
    sensor.drawImage(
      canvas,
      transform.e + (flightCenter[0] - 1.12 * wingSpan) * d,
      transform.f + (flightCenter[1] - 0.64 * wingSpan) * d,
      2.24 * wingSpan * d,
      1.28 * wingSpan * d,
      0,
      0,
      W,
      H,
    );
    const rgb = sensor.getImageData(0, 0, W, H).data;
    if (previousPixels) {
      for (let i = 0; i < N; i++) {
        const j = i * 4,
          r = rgb[j],
          v = rgb[j + 1],
          b = rgb[j + 2];
        const delta = r - Math.min(v, b),
          hue = (60 * (v - b)) / (delta || 1);
        const changed =
          abs(previousPixels[j] - r) +
          abs(previousPixels[j + 1] - v) +
          abs(previousPixels[j + 2] - b);
        marked[i] =
          r > 116 &&
          r >= v &&
          delta > 0.42 * r &&
          hue >= 12 &&
          hue <= 53 &&
          changed > 36
            ? 1
            : 0;
      }
      let best = 2,
        pos;
      for (let i = 0; i < N; i++)
        if (marked[i]) {
          let tail = 1,
            x = 0,
            y = 0;
          queue[0] = i;
          marked[i] = 0;
          for (let k = 0; k < tail; k++) {
            const j = queue[k],
              a = j % W;
            x += a;
            y += Math.floor(j / W);
            for (const p of [
              j - W,
              j + W,
              a > 0 ? j - 1 : -1,
              a < W - 1 ? j + 1 : -1,
            ])
              if (marked[p]) {
                queue[tail++] = p;
                marked[p] = 0;
              }
          }
          if (tail > best) {
            best = tail;
            pos = [(x / tail - W / 2) * 0.01, (y / tail - H / 2) * 0.01, t];
          }
        }
      // A wing opens and closes several times per second. Dampen the lateral
      // jumps when the brighter of the two connected components switches.
      if (pos) {
        const last = points.at(-1);
        if (last && t - last[2] < 0.16 && distance(pos, last) < 0.24) {
          const weight = 1 - Math.exp(-(t - last[2]) / 0.055);
          pos = [...mix(last, pos, weight), t];
        }
        points.push(pos);
      }
    }
    previousPixels = rgb;
    points = points.filter((p) => t - p[2] < trailSpan());
    panel.dataset.trail = points.length;
    return points;
  }
  track.reset = () => {
    points = [];
    previousPixels = null;
    sampled = -1;
    panel.dataset.trail = "0";
  };
  return track;
}
const flightPeriod = 7.6;
const trailSpan = () => (failures > 1 ? 3.55 : failures ? 2.95 : 2.25);
// Negative time is the ascent from the flower in Sprout. The shutter sees
// the same continuous path before and after the crossing into Flow.
function flightPose(t) {
  const spread = reduced() ? 0.76 : 0.62 + 0.37 * sin(22 * t);
  if (t < 0) {
    // Leave the flower from rest. The final control arm is one second of
    // eight-shaped flight, matching both velocity components at the join.
    const u = clamp(1 + t / 3);
    const k = u * u * (2 - u),
      v = 1 - k;
    const speed = (wingSpan * T) / flightPeriod;
    const bend = [flightCenter[0] - speed, flightCenter[1] + 0.9 * speed];
    const a = mix([974, 679], [1004, 541], k);
    const b = mix([1004, 541], bend, k);
    const c = mix(bend, flightCenter, k);
    const p = mix(a, b, k),
      q = mix(b, c, k);
    const heading = Math.atan2(q[0] - p[0], p[1] - q[1]);
    return [...mix(p, q, k), 21 - 4 * v, spread, heading];
  }
  const q = (t * T) / flightPeriod;
  const point = flightAt([sin(q), -0.45 * sin(2 * q)]);
  const turn = Math.atan2(-0.9 * cos(2 * q), cos(q)) + PI / 2;
  return [...point, 21, spread, turn];
}
let wingPrint;
function wingEcho([x, y, r, spread, turn]) {
  // Flatten the old wing first, so its overlapping veins fade as one image.
  if (!wingPrint) {
    wingPrint = surface(128, 128);
    drawButterfly(wingPrint.getContext("2d"), 64, 64, 64);
  }
  g.translate(x, y);
  g.rotate(turn);
  g.scale(0.085 + 0.915 * spread, 1);
  g.drawImage(wingPrint, -r, -r, 2 * r, 2 * r);
}
function butterflyAt(t, resolved = null, sample = null) {
  const pose = flightPose(t);
  drawButterfly(g, ...pose);
  // Read the real wings before adding any synthetic exposures or dust.
  const points = sample ? sample(t) : [];
  afterimages(g, t, 0.105, flightPose, wingEcho, resolved, 0.34);
  return points;
}
function quietFlight() {
  // With motion reduced the player gets separated glimpses of each bank,
  // not a stationary butterfly with no way to infer the path.
  for (const start of [0, 39, 66, 107, 131, 163, 186, 218]) {
    const pts = shape(5)
      .slice(start, start + 17)
      .map(flightAt);
    for (let j = 0; j < pts.length; j += 2) {
      const k = 0.26 + 0.68 * sin((PI * j) / 16);
      light("gold", ...pts[j], 9, k * 0.52);
      light("hot", ...pts[j], 3.5, k);
    }
  }
}
function flight(t, shown = null) {
  const still = reduced();
  const body = flightPose(still ? 0 : t);
  const points = butterflyAt(still ? 0 : t, shown, still ? null : tracker);
  g.save();
  g.globalCompositeOperation = "lighter";
  const done = phase === "done";
  if (still && !done) {
    g.globalAlpha = shown ? 1 - shown(flightCenter) : 1;
    quietFlight();
    g.globalAlpha = 1;
  }
  const span = trailSpan();
  const held = phase === "draw" ? ease((now() - since) / 0.28) : 0;
  const strength = 0.82 + 0.18 * held;
  for (let i = 0; i < points.length; i++) {
    const [x, y, born] = points[i];
    const age = t - born;
    const p = flightAt([x, y]);
    const resolved = done ? 1 : shown ? shown(p) : 0;
    const fade = (1 - ease(age / span)) * ease(age / 0.09);
    const glow = fade * strength * (1 - resolved);
    // Discrete flecks with uneven spacing, not a bright continuous guide.
    const seed = born * 73.8;
    const dx = sin(seed) * age * 2.6;
    const dy = cos(seed * 1.3) * age * 2.1 - age * age * 1.35;
    light("gold", p[0] + dx, p[1] + dy, 12 + 3 * sin(seed), glow * 0.32);
    light(
      "hot",
      p[0] + dx,
      p[1] + dy,
      3.4 + cos(seed),
      glow * (0.72 + 0.22 * sin(seed * 2)),
    );
    if (cos(seed) > 0.35) light("gold", p[0] - dy, p[1] + dx, 2.7, glow * 0.74);
  }
  const crossing = still
    ? 0.38
    : 1 - ease(abs(sin((T * t) / flightPeriod)) / 0.25);
  const pulse = crossing * (done ? 0 : shown ? 1 - shown(flightCenter) : 1);
  light("gold", ...flightCenter, 41, 0.28 * pulse);
  light("hot", ...flightCenter, 12, 0.83 * pulse);
  light("gold", body[0], body[1], 42, 0.18 * (shown ? 1 - shown(body) : 1));
  g.restore();
}
const motionClear = () => 1;
// Resolved motes are distinct points carried by one current, not new streaks.
function movingDust(t, shown, gustAge = -1) {
  if (reduced()) return;
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let i = 1; i <= 63; i++) {
    const x = 720 + 655 * sin(i * 8.72),
      y = 435 + 345 * cos(i * 17.15);
    const gust = ease((gustAge - (1380 - x) / 1200) / 2.45);
    const p = [
      x +
        49 * cos(0.86 * t + i) +
        7 * sin(1.42 * t + i) -
        gust * (90 + 44 * sin(i)),
      y +
        22 * sin(1.19 * t + i * 0.84) +
        28 * sin(gust * PI * 2 + i) * sin(gust * PI),
    ];
    const f =
      (0.45 + 0.39 * cos(i * 1.1 + t)) * (0.63 + 0.37 * sin(i * 9) ** 2);
    const strength = shown ? shown(p) : 0;
    light("hot", ...p, 2.1 + 1.3 * abs(cos(i)), f * (0.55 + 0.55 * strength));
  }
  g.restore();
}
function movingRoom(shown = null, age = -1) {
  const time = leafTime + clock;
  const rippling = phase === "reveal";
  const gustAge = reduced() ? -1 : age;
  if (!rippling) g.drawImage(vision.color, ...roomFrame.rect);
  if (gustAge >= 0) {
    g.save();
    g.translate(roomFrame.x, roomFrame.y);
    g.scale(roomFrame.s, roomFrame.s);
    windInBasin(gustAge);
    g.restore();
  }
  waterDetail(g, roomFrame, time, rippling ? null : vision.color, 1, {
    foliage: 1,
    wind: 1,
    hint: 0,
    time,
    resolved: shown,
    gustAge,
  });
  g.save();
  g.translate(roomFrame.x, roomFrame.y);
  g.scale(roomFrame.s, roomFrame.s);
  g.lineCap = g.lineJoin = "round";
  receiver ??= createReceiver();
  receiver.sample(time, true);
  monitor();
  autumnLeaf(Math.max(0, gustAge));
  if (gustAge < 0) flight(clock, shown);
  else sunlight(gustAge);
  movingDust(clock, shown, gustAge);
  g.restore();
  if (gustAge >= 0) encounter(gustAge);
}
function restoreMotion(progress) {
  refraction ??= createRefraction(g, vision.color, vision.color, releasePoint);
  const shown = refraction.draw(progress, roomFrame);
  movingRoom(shown);
  const k = ease(progress * 10);
  light("core", ...roomFrame.point(releasePoint), 8 + 16 * k, 1 - k);
}
const fragments6 = [
  [0, 65],
  [81, 146],
  [164, 240],
];
function fan(t, trail) {
  ellipse(0, 0, 108, 108, "#111919");
  ellipse(0, 0, 104, 104, "#72736a");
  ellipse(0, 0, 100, 100, "#101719");
  g.save();
  g.rotate(t * 1.48);
  for (let j = 0; j < 6; j++) {
    g.rotate(T / 6);
    const gradient = g.createLinearGradient(0, 0, 82, -36);
    gradient.addColorStop(0, "#202b2c");
    gradient.addColorStop(0.65, "#606862");
    gradient.addColorStop(1, "#273434");
    g.fillStyle = gradient;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(41, 1, 64, -83, 87, -32);
    g.quadraticCurveTo(102, 23, 9, 12);
    g.fill();
    mark(
      [
        [24, 0],
        [72, -14],
        [91, -12],
      ],
      "#bca97465",
      1.4,
    );
  }
  g.restore();
  for (let j = 0; j < 5; j++) {
    g.beginPath();
    g.arc(0, 0, 26 + j * 18, 0, T);
    g.strokeStyle = "#9b9d9048";
    g.lineWidth = 1.1;
    g.stroke();
  }
  ellipse(0, 0, 22, 22, "#1c2726");
  ellipse(0, 0, 14, 14, "#676250");
  ellipse(0, 0, 9, 9, "#1a2523");
  if (trail)
    for (let i = 0; i < 50; i++) {
      const a = t * 1.48 - i * 0.044;
      light("hot", 80 * cos(a), 80 * sin(a), 7, trail * (1 - i / 50) ** 2);
    }
}
function systems(a) {
  g.save();
  g.translate(...origin);
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 7; i++) {
    const p = (i * T) / 8 - PI / 2,
      power = ease((a - 0.45 - i * 0.34) / 0.38);
    const x = R * 0.78 * cos(p),
      y = R * 0.78 * sin(p);
    light("gold", x, y, 34, power * 0.65);
    light("hot", x, y, 9, power);
  }
  g.restore();
  if (a > 3.1) whisper.textContent = "行动系统 · 离线";
}
