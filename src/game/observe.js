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
// Generate independent sensor reads of one stable CRT trace. A rolling mean in
// display coordinates rejects changing snow; unattended static stays noisy.
function createReceiver() {
  const W = 264,
    H = 122,
    screen = surface(W, H),
    ctx = screen.getContext("2d");
  const base = ctx.createImageData(W, H),
    samples = [],
    sum = new Float32Array(W * H);
  const signal = Float32Array.from(sum, (_, i) => {
    const x = i % W,
      y = Math.floor(i / W),
      delta = y - H / 2 + 46.8 * sin((3 * PI * (x - 12)) / 240);
    return x >= 12 && x <= 252
      ? 125 * Math.exp((-delta * delta) / 4) +
          39 * Math.exp((-delta * delta) / 70)
      : 0;
  });
  let last = -1,
    capacity = 1;
  function sample(t, quiet) {
    if (t - last < 1 / 17 && !reduced()) return;
    if (reduced() && last >= 0) return;
    capacity = quiet
      ? Math.min(46, capacity + Math.min(2, (t - last) * 16))
      : Math.max(1, capacity - 2);
    last = t;
    const count = reduced() ? 25 : 1;
    for (let j = 0; j < count; j++) {
      const read = new Float32Array(sum.length);
      samples.push(read);
      for (let i = 0; i < sum.length; i++) {
        read[i] = signal[i] + 390 * (Math.random() - 0.5);
        sum[i] += read[i];
      }
    }
    while (samples.length > (reduced() ? 25 : Math.floor(capacity))) {
      const first = samples.shift();
      for (let i = 0; i < sum.length; i++) sum[i] -= first[i];
    }
    for (let i = 0; i < sum.length; i++) {
      const v = 52 + sum[i] / samples.length;
      base.data[i * 4] = base.data[i * 4 + 1] = base.data[i * 4 + 2] = v;
      base.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(base, 0, 0);
  }
  return { screen, sample };
}
let receiver,
  tracker,
  flightPoints = [];
function resetClues() {
  receiver = stage === 3 ? createReceiver() : null;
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
      breatheOnGlass(t);
      break;
    case 3:
      inRoom(vision.gray, () => {
        vision.noise(time, 0.74, 1440, 900);
        receiver.sample(t, foundAt !== null);
        monitor(false, focus);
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
      vision.noise(clock, 0.74 * ease((a - durations[2] - 1.4) / 1.6), 1440, 900);
      g.restore();
      break;
    case 3:
      inRoom(vision.gray, () => {
        plantAt(t, 0, 0, true);
        monitor(true, 1);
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
