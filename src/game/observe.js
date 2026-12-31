// Only the final approach to the mirror leaves the fitted room frame.
function study(paint, x, y, r) {
  g.save();
  g.translate(x, y);
  g.scale(r / 100, r / 100);
  g.lineCap = g.lineJoin = "round";
  paint();
  g.restore();
}
function surface(width, height) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}
function inRoom(layer, paint) {
  g.save();
  roomFrame.clip(g);
  g.translate(roomFrame.x, roomFrame.y);
  g.scale(roomFrame.s, roomFrame.s);
  g.beginPath();
  g.rect(0, 0, 1440, 900);
  g.clip();
  g.drawImage(layer, 0, 0);
  if (stage >= 3) drawDew(g, 3.65, layer === scene.edges ? 0 : 1);
  if (stage >= 4 && receiver && layer !== scene.edges) monitor();
  g.lineJoin = g.lineCap = "round";
  paint();
  g.restore();
}
function mark(points, col, width) {
  g.beginPath();
  for (const p of points) g.lineTo(...p);
  g.strokeStyle = col;
  g.lineWidth = width;
  g.stroke();
}
function ellipse(x, y, a, b, color) {
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, T);
  g.fillStyle = color;
  g.fill();
}
// The receiver samples the ENTIRE glass, including its stable double crest.
// Keep unclipped readings in a ring: clipping the noisy frames before averaging
// would bias dark and bright pixels toward the same gray.
function createReceiver() {
  const W = 264,
    H = 200,
    limit = 46;
  const screen = surface(W, H),
    ctx = screen.getContext("2d");
  const frame = ctx.createImageData(W, H);
  const sum = new Float32Array(W * H);
  const samples = Array.from(
    { length: limit },
    () => new Float32Array(sum.length),
  );
  const signal = Float32Array.from(sum, (_, i) => {
    const x = i % W,
      y = Math.floor(i / W);
    const d = y - H / 2 + 46.8 * sin((3 * PI * (x - 12)) / 240);
    return x >= 12 && x <= 252
      ? 112 * Math.exp((-d * d) / 5) + 34 * Math.exp((-d * d) / 78)
      : 0;
  });
  let first = 0,
    count = 0,
    stamp = -1,
    settled = 0,
    movingUntil = -1;
  let spill = 0;
  let anchor = roomFrame;
  function move(view) {
    const a = anchor.point(props[3]),
      b = view.point(props[3]);
    // Even a zoom centred exactly on the CRT changes the sensor footprint.
    if (distance(a, b) + 115 * abs(anchor.s - view.s) < 1.2) return;
    anchor = view;
    movingUntil = clock + 0.35;
  }
  function read(capacity) {
    while (count >= capacity) {
      const oldest = samples[first];
      for (let i = 0; i < sum.length; i++) sum[i] -= oldest[i];
      first = (first + 1) % limit;
      count--;
    }
    const latest = samples[(first + count) % limit];
    for (let i = 0; i < sum.length; i++) {
      latest[i] = signal[i] + 580 * (Math.random() - 0.5);
      sum[i] += latest[i];
    }
    count++;
  }
  function sample(t, solved = false, preview = false) {
    const rate = noiseRate;
    const next = noiseFrame(t);
    const steps = stamp < 0 ? 1 : Math.min(4 * rate, next - stamp);
    if (steps <= 0 && (!solved || count === limit)) return;
    stamp = next;
    // A partly cropped screen still receives a signal when its centre leaves view.
    const [x, y] = roomFrame.point(props[3]);
    const [left, top, width, height] = roomFrame.frame;
    const visible =
      abs(x - left - width / 2) < width / 2 + 57.5 * roomFrame.s &&
      abs(y - top - height / 2) < height / 2 + 43.5 * roomFrame.s;
    for (let j = steps - 1; j >= 0; j--) {
      const steady = !preview && visible && t - j / rate >= movingUntil;
      settled = solved
        ? 3.5
        : Math.min(3.5, Math.max(0, settled + (steady ? 1 : -11) / rate));
      const capacity = 1 + Math.floor(45 * clamp((settled - 0.5) / 3));
      read(capacity);
    }
    if (solved && count < limit) {
      while (count < limit) read(limit);
      settled = 3.5;
    }
    if (stage === 3) panel.dataset.samples = count;
    // Estimate the stable trace separately from the display's live snow.
    // A uniform +/-290 reading has std dev 290/sqrt(3); suppress fluctuations
    // below two standard errors of the current rolling mean.
    const floor = (2 * 290) / Math.sqrt(3 * count);
    const gain = 1.65 * ease(settled / 3.5);
    for (let i = 0; i < sum.length; i++) {
      const v = 22 + gain * Math.max(0, sum[i] / count - floor);
      frame.data[i * 4] = frame.data[i * 4 + 1] = frame.data[i * 4 + 2] = v;
      frame.data[i * 4 + 3] = 255;
    }
    let luminance = 0;
    for (let i = 0; i < sum.length; i += 379) luminance += frame.data[i * 4];
    spill = clamp(luminance / (75 * Math.ceil(sum.length / 379)));
    ctx.putImageData(frame, 0, 0);
  }
  return {
    screen,
    sample,
    move,
    get spill() {
      return spill;
    },
  };
}
let receiver,
  tracker,
  flightPoints = [];
function resetClues() {
  delete panel.dataset.samples;
  if (stage === 3) receiver = createReceiver();
  else if (stage < 3) receiver = null;
  panel.dataset.stored = "0";
}
function plantAt(t, color, bloom = 0, covered = false) {
  study(() => drawPlant(t, covered ? 4 : 5, color, bloom), ...props[4]);
}
function observe(t) {
  const time = reduced() ? 0 : clock,
    focus = attention();
  switch (stage) {
    case 2:
      g.drawImage(scene.edges, ...roomFrame.rect);
      waterDetail(g, roomFrame, clock, scene.edges);
      sensorNoise(g, roomFrame, frameTime, faintGrain);
      breatheOnGlass(t);
      break;
    case 3:
      inRoom(vision.gray, () => {
        receiver.sample(clock);
        monitor();
        // Sensor noise belongs to the entire image, including the CRT glass.
        sensorNoise(g, roomFrame, frameTime, 1);
      });
      break;
    case 4:
      inRoom(vision.gray, () => {
        g.globalAlpha = 0.67 + 0.33 * focus;
        plantAt(time, 0, 0, true);
      });
      break;
    case 5:
      inRoom(vision.color, () => {
        plantAt(time, 1);
        flight(time, focus);
      });
      break;
    case 6:
      inRoom([scene.edges, vision.isolate, vision.color][mode], () => {
        drawFragment(mode, time, focus);
        if (focus && (stored | (1 << mode)) === 7) {
          const [x, y, r] = fragmentPose(mode);
          for (const [i, [a, b]] of fragments6.entries())
            if (i !== mode) {
              const points = shape(6)
                .slice(a, b + 1)
                .map(([u, v]) => [x + u * r, y + v * r]);
              mark(points, `rgba(255,223,147,${focus * 0.56})`, 1.6);
            }
        }
      });
      break;
    case 7:
      inRoom(vision.color, () => {
        plantAt(time, 1, 0.54);
        study(() => drawPalm(time, -1), ...props[7]);
      });
      break;
  }
}
function reward(a) {
  const t = reduced() ? 0 : clock + a;
  switch (stage) {
    case 2:
      g.drawImage(vision.gray, ...roomFrame.rect);
      waterDetail(g, roomFrame, clock, vision.gray, 1);
      g.save();
      g.translate(roomFrame.x, roomFrame.y);
      g.scale(roomFrame.s, roomFrame.s);
      const snow = ease((a - durations[2] - 1.4) / 1.6);
      if (snow > 0) {
        receiver ??= createReceiver();
        receiver.sample(clock, false, true);
        g.save();
        g.globalAlpha = snow;
        monitor();
        g.restore();
      }
      g.restore();
      sensorNoise(g, roomFrame, frameTime, 1);
      break;
    case 3:
      inRoom(vision.gray, () => {
        plantAt(t, 0, 0, true);
        receiver.sample(clock, true);
        monitor();
      });
      break;
    case 4:
      inRoom(vision.tint(a, sites[4].slice(0, 2)), () => {
        plantAt(t, ease((a - 1) / 3));
        if (a > 9) {
          const k = ease((a - 10.6) / 2.9);
          g.globalAlpha = ease((a - 9) / 1.7);
          drawButterfly(
            g,
            1080 - 151 * k,
            575 - 178 * k + sin(t * 3) * 4,
            20,
            0.63 + 0.32 * sin(13 * t),
            0.23,
          );
        }
      });
      break;
    case 5:
      inRoom(vision.color, () => {
        plantAt(t, 1);
        motionEcho(t, a);
      });
      break;
    case 6:
      inRoom(vision.color, () => plantAt(t, 1, 0.54));
      systems(a);
      break;
    case 7: {
      inRoom(vision.color, () => {
        plantAt(t, 1, 0.54 + 0.46 * ease(a / 2.7));
        if (a < 3.9) study(() => drawPalm(t, a), ...props[7]);
      });
      if (a > 3.7) {
        if (!mirror) mirror = createMirror();
        const k = ease((a - 3.7) / 3.6),
          size = reduced() ? 1 : 0.27 + 0.73 * k;
        const lift = reduced() ? 0 : 0.68 * h * (1 - ease((a - 3.7) / 1.35));
        g.save();
        g.translate(
          cx,
          h * 0.5 + lift + (reduced() ? 0 : 7 * sin(a * 8) * sin(PI * k)),
        );
        g.scale(size, size);
        g.translate(-cx, -h * 0.5);
        mirror.draw(0, -1, reduced() ? 1 : k);
        g.restore();
      }
      break;
    }
  }
}
