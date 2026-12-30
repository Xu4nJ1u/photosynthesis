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
      if (pos) points.push(pos);
    }
    previousPixels = rgb;
    points = points.filter((p) => t - p[2] < (failures ? 2.8 : 1.95));
    return points;
  }
  track.reset = () => {
    points = [];
    previousPixels = null;
    sampled = -1;
  };
  return track;
}
function flight(t, focus) {
  const q = (t * T) / 7.6,
    x = sin(q),
    y = -0.45 * sin(2 * q);
  if (reduced() && focus) {
    // Leave broken arcs, still legible against the sun without moving the wings.
    for (const i of [12, 49, 87, 132, 169, 207]) {
      const arc = shape(5)
        .slice(i, i + 19)
        .map(flightAt);
      mark(arc, "#1d211cb0", 4);
      mark(arc, "#ffe2a0", 1.6);
      light("hot", ...arc.at(-1), 7, 0.85);
    }
  }
  const b = flightAt([x, y]);
  drawButterfly(
    g,
    ...b,
    21,
    0.62 + 0.37 * sin(22 * t),
    Math.atan2(-0.9 * cos(2 * q), cos(q)) + PI / 2,
  );
  const points = tracker(t);
  flightPoints = [b, ...points.map(flightAt)];
  g.save();
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = 0.12 + 0.88 * focus;
  for (const [a, c, time] of points) {
    const power =
      (1 - ease((t - time) / (failures ? 2.8 : 1.95))) * ease((t - time) / 0.1);
    light("gold", ...flightAt([a, c]), 15, power * 0.34);
    light("hot", ...flightAt([a, c]), 4, power * 0.94);
  }
  light("gold", ...b, wingSpan * 0.32, 0.26);
  if (abs(x) < 0.15)
    light("hot", ...flightCenter, 27, 0.74 * (1 - abs(x) / 0.15));
  g.restore();
}
function motionEcho(t, age) {
  const amount = 1 - ease((age - 2) / 2);
  for (let i = 0; i < 44; i++) {
    const x = (0.5 + 0.5 * sin(i * 617)) * 1440,
      y = (0.5 + 0.5 * cos(7 * i)) * 900;
    for (let j = 0; j <= (amount ? 9 : 0); j++) {
      const u = t - j * 0.066;
      light(
        "hot",
        x + 26 * cos(u + i),
        y + 17 * sin(u * 1.15 + i * 62),
        j ? 3 : 5,
        j ? 0.19 * amount * (1 - j / 10) : 0.58,
      );
    }
  }
  if (amount)
    study(
      () => {
        g.globalAlpha = amount;
        fan(t, amount);
      },
      94,
      445,
      38,
    );
  const q = (t * T) / 7.6,
    pos = flightAt([sin(q), -0.45 * sin(2 * q)]);
  drawButterfly(
    g,
    ...pos,
    21,
    0.62 + 0.37 * sin(22 * t),
    Math.atan2(-0.9 * cos(2 * q), cos(q)) + PI / 2,
  );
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
