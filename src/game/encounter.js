// A gust crosses the porthole after Flow. Displace only the tips of the
// photographed trees, not the glass, window rim, distant peaks or hanging vine.
let treetops, nearFocus;
function windInTrees(age) {
  const power = ease(age / 0.65) * (1 - ease((age - 3.1) / 2.6));
  if (!power) return;
  const left = 776,
    top = 328,
    width = 338,
    height = 191;
  if (!treetops) {
    const c = surface(width, height).getContext("2d");
    c.drawImage(vision.color, -left, -top);
    const pixels = c.getImageData(0, 0, width, height);
    const tips = [];
    // Gaps leave the two branches of the permanent crack untouched.
    for (const [x, y, end, v] of [
      [779, 369, 837, 405],
      [797, 402, 825, 424],
      [847, 423, 880, 410],
      [880, 410, 899, 415],
      [921, 420, 959, 438],
      [959, 438, 989, 391],
      [989, 391, 1042, 363],
      [1042, 363, 1111, 329],
      [953, 476, 1046, 407],
      [1046, 407, 1102, 394],
    ]) {
      for (let i = x; i < end; i++) {
        const line = y + ((v - y) * (i - x)) / (end - x);
        const taper = ease((i - x) / 9) * ease((end - i) / 9);
        for (let j = Math.max(top, Math.floor(line) - 17); j < line + 24; j++) {
          const f =
            taper * ease((j - line + 17) / 10) * ease((line + 24 - j) / 24);
          if (f > 0) tips.push([4 * ((j - top) * width + i - left), i, j, f]);
        }
      }
    }
    treetops = { c, pixels, tips, source: pixels.data.slice() };
  }
  const { c, pixels, tips, source } = treetops;
  const out = pixels.data;
  for (const [p, x, y, weight] of tips) {
    const breeze = age - (1114 - x) / 360;
    const dx =
      power *
      weight *
      (1.2 * sin(4 * breeze + y * 0.025) + 0.55 * sin(7 * breeze + 0.18 * x));
    const q = p + 4 * Math.sign(dx),
      f = Math.min(1, abs(dx));
    for (let k = 0; k < 3; k++)
      out[p + k] = source[p + k] + f * (source[q + k] - source[p + k]);
  }
  c.putImageData(pixels, 0, 0);
  g.drawImage(c.canvas, left, top);
}

// A curled leaf already attached to the photographed strand at its last node.
function autumnLeaf(age) {
  const t = Math.max(0, age - 0.68);
  const k = ease(t / 4.7);
  g.save();
  g.translate(
    756 - 246 * k - 68 * sin(5 * PI * k) * sin(PI * k),
    468 + 381 * k + 12 * sin(10 * PI * k) * sin(PI * k),
  );
  g.rotate(0.58 + 1.15 * sin(k * PI * 6) + k * 2.45);
  g.scale(0.82 * cos(k * PI * 5), 1 + 0.24 * k);
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-7, 5, -13, 14, -4, 26);
  g.bezierCurveTo(-1, 20, 10, 12, 0, 0);
  const tint = g.createLinearGradient(-7, 0, 6, 0);
  tint.addColorStop(0, "#71532b");
  tint.addColorStop(0.55, "#e4b351");
  tint.addColorStop(1, "#936221");
  g.fillStyle = tint;
  g.fill();
  g.beginPath();
  g.moveTo(0, -2);
  g.quadraticCurveTo(-5, 9, -4, 25);
  g.strokeStyle = "#ffe797af";
  g.lineWidth = 0.85;
  g.stroke();
  g.restore();
}

function sunlight(age) {
  const power = ease(age / 1.1) * (1 - ease((age - 3.7) / 2.2));
  if (!power) return;
  g.save();
  g.globalCompositeOperation = "screen";
  // Light broken by the moving canopy, following the existing diagonal beam.
  for (let i = 0; i < 38; i++) {
    const t = age * 2.4 + i * 1.74;
    const x = 574 + 184 * sin(i * 37.1) + 16 * cos(t),
      y = 754 + 87 * cos(i * 6.98) + 6 * sin(t);
    light(
      "gold",
      x,
      y,
      34 + 14 * sin(i),
      power * (0.062 + 0.046 * sin(t)),
      0.24,
    );
  }
  g.translate(554, 386);
  g.rotate(-0.85);
  for (let i = 0; i < 8; i++)
    light(
      "hot",
      54 * cos(i * 4) + 10 * sin(age * 3 + i),
      50 * sin(i * 4),
      45,
      power * (0.054 + 0.044 * cos(age * 2 + i)),
      0.36,
    );
  g.restore();
}

// The near plane is measured against the aperture, not the camera's zoom.
// A light defocus includes the live TV, water and leaves, never the pointer.
function focusNear(amount) {
  if (amount <= 0) return;
  const [x, y, w, h] = roomFrame.frame;
  const d = g.getTransform().a;
  nearFocus ??= surface(288, 180).getContext("2d");
  nearFocus.drawImage(canvas, x * d, y * d, w * d, h * d, 0, 0, 288, 180);
  g.save();
  g.globalAlpha = 0.96 * amount;
  g.filter = `blur(${Math.max(0.5, w * d * 0.0036 * amount)}px)`;
  g.drawImage(nearFocus.canvas, x, y, w, h);
  g.restore();
}
let departureTime;
// Follow the current loop into a banking turn. The far end is in room
// coordinates; the near end passes the eye, independent of room magnification.
function encounterPath(age) {
  const [left, top, width, height] = roomFrame.frame;
  const unit = width / 1440;
  const turn = clamp((age - 0.36) / 0.96);
  const coast = Math.min(age, 0.36) + 0.96 * turn * (1 - turn / 2);
  const far = flightPose(departureTime + coast);
  const approach = ease((age - 0.87) / 2.22);
  const depart = clamp((age - 4.04) / 1.74);
  const bob = age * 4.2;
  // Cross the near plane in a shallow climbing arc. A full wing span of
  // clearance lets the aperture clip the last wing even at maximum zoom.
  const near = [
    left +
      width * 0.51 +
      unit * (15 * sin(bob) + 1080 * depart ** 2 * (1.6 - 0.6 * depart)),
    top +
      height * 0.467 +
      unit * (11 * cos(bob) - 333 * depart ** 2 - 28 * sin(PI * depart) ** 2),
  ];
  const point = mix(roomFrame.point(far), near, approach);
  point[1] -= unit * 64 * sin(PI * approach);
  // Interpolate distance, so the wings grow fastest near the viewer. Keep
  // them close as they leave instead of shrinking back to the window.
  const depth = ease((age - 0.72) / 2.46);
  const radius = 1 / ((1 - depth) / (21 * roomFrame.s) + depth / (145 * unit));
  return {
    point,
    radius: radius * (1 - 0.17 * depart ** 2),
    angle: far[4],
    depth,
    unit,
  };
}
function encounter(age) {
  const { point, radius, angle, depth, unit } = encounterPath(age);
  const [left, , width] = roomFrame.frame;
  if (age > 4.04 && point[0] - 1.6 * radius > left + width) return;
  const turn = ease((age - 0.36) / 0.96);
  const away = ease((age - 3.78) / 0.89);
  const t = departureTime + age;
  const before = encounterPath(age - 0.01).point;
  const after = encounterPath(age + 0.01).point;
  // Differentiate with the same camera for both samples. A wheel or pan
  // gesture can never contribute a spurious turn to the flight direction.
  const dx = (after[0] - before[0]) / (0.02 * unit);
  const dy = (after[1] - before[1]) / (0.02 * unit);
  const lateral = 0.74 * Math.tanh(dx / 300);
  const lift = -0.52 + 0.23 * Math.tanh(dy / 180);
  const exit = Math.atan2(Math.max(200, dx), -dy + 125 * (1 - away));
  const x =
    (1 - turn) * sin(angle) + turn * ((1 - away) * lateral + away * sin(exit));
  const y =
    -(1 - turn) * cos(angle) + turn * ((1 - away) * lift - away * cos(exit));
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  // A nearly head-on approach levels the wings, then one wing dips as the
  // butterfly banks before peeling away. Unwrap around a fixed tangent.
  const end = flightPose(departureTime + 0.84)[4];
  const start =
    Math.atan2(sin(end), cos(end)) +
    Math.atan2(sin(angle - end), cos(angle - end));
  const level = ease((age - 0.44) / 1.42);
  const bank =
    start * (1 - level) +
    level * ((1 - away) * (0.25 * lateral + 0.06 * sin(4 * age)) + away * exit);
  const spread = 0.62 + 0.37 * sin(22 * t);
  const open = Math.acos(0.085 + 0.915 * spread);
  const hover = ease((age - 2.45) / 0.62) * (1 - away);
  const beat =
    (1 - turn) * open + turn * (0.29 + (0.54 - 0.22 * hover) * cos(22 * t));
  focusNear(ease((depth - 0.67) / 0.33) * (1 - ease((age - 4.47) / 1.18)));
  drawButterfly(g, ...point, radius, spread, Math.atan2(x, -y), {
    forward: [x, y, z],
    bank,
    beat,
  });
}
