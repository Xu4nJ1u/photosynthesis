// The four facets are the only scored points. Hairline splits are permanent
// features of the pane, not extra waypoints. All positions are in room space.
const { glassFissure, fractureLine } = (() => {
  const [a, b, c, d] = lamps;
  const main = [
    a,
    [1051, 161],
    [1033, 167],
    [1023, 176],
    [1013, 178],
    [989, 193],
    [976, 196],
    [958, 207],
    [951, 207],
    [938, 216],
    b,
    [933, 239],
    [939, 251],
    [954, 264],
    [958, 274],
    [977, 292],
    c,
    [965, 322],
    [956, 335],
    [940, 342],
    [918, 362],
    [898, 372],
    [891, 381],
    [875, 389],
    [858, 406],
    [846, 413],
    [839, 423],
    [821, 435],
    d,
  ];
  const splits = [
    [a, [1061, 167], [1063, 175], [1057, 184]],
    [
      [1023, 176],
      [1005, 170],
      [998, 171],
      [979, 163],
    ],
    [
      [976, 196],
      [972, 212],
      [965, 224],
    ],
    [b, [895, 222], [881, 227], [862, 225], [851, 230]],
    [
      [895, 222],
      [888, 214],
      [872, 209],
    ],
    [
      [954, 264],
      [947, 274],
      [947, 282],
      [939, 296],
    ],
    [c, [1001, 313], [1011, 322], [1030, 325], [1042, 333]],
    [
      [918, 362],
      [912, 382],
      [913, 391],
      [903, 409],
    ],
    [
      [858, 406],
      [842, 404],
      [833, 408],
      [817, 406],
    ],
    [d, [796, 450], [788, 459]],
    [d, [806, 458], [798, 469]],
  ];
  // Fine fixed steps in the fracture catch white light on one lip and cast
  // a hairline shadow on the other. Taper each split to nothing at its tip.
  const runs = [main, ...splits].map((line, branch) => {
    const points = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const start = line[i - 1],
        end = line[i];
      const p = mix(start, end, 0.35 + 0.18 * sin(i * 21 + branch));
      const offset = (branch ? 0.69 : 1.38) * cos(i * 41 + branch * 13);
      points.push([p[0] + offset, p[1] - offset * 0.48], end);
    }
    return points;
  });
  function glassFissure(ctx, onEdges) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "bevel";
    for (const [branch, points] of runs.entries()) {
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i - 1],
          [u, v] = points[i];
        const taper = 1 - i / points.length;
        const size = branch ? 0.23 + 0.76 * taper : 1.04 + 0.84 * taper;
        const gleam = 0.82 + 0.16 * cos(i * 13.75 + branch);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(u, v);
        ctx.lineWidth = size * 1.95;
        ctx.strokeStyle = onEdges ? "#00070bde" : "#17262b94";
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 0.35, y - 0.53);
        ctx.lineTo(u - 0.35, v - 0.53);
        ctx.lineWidth = size;
        ctx.strokeStyle = `rgba(236,248,251,${gleam * (branch ? 0.65 * taper : 1)})`;
        ctx.stroke();
        if (!branch && i % 7 === 2) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo((x + u) * 0.5 + 1.8, (y + v) * 0.5 + 2.4);
          ctx.lineTo(u, v);
          ctx.fillStyle = "#edfaff5c";
          ctx.fill();
        }
      }
    }
    // An exposed chip remains visible at each turn even in leaf shadow.
    for (const [i, p] of lamps.entries()) {
      ctx.save();
      ctx.translate(...p);
      ctx.rotate(facets[i].angle);
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(1, -1.7);
      ctx.lineTo(6, 0.4);
      ctx.lineTo(0, 1.2);
      ctx.fillStyle = onEdges ? "#f1fbff" : "#ffffefc0";
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  return { glassFissure, fractureLine: runs[0] };
})();

// One moving gap in the foliage: project the facets onto its direction of
// travel. The leading edge is quicker than the falloff into leaf shadow.
function delayAt([x, y]) {
  return (y - lamps[0][1] + 0.09 * (lamps[0][0] - x)) / 163;
}
const facets = lamps.map(([x, y], i) => {
  const [u, v] = lamps[i === 3 ? 2 : i + 1];
  return {
    delay: delayAt([x, y]),
    angle: Math.atan2(v - y, u - x),
    size: [0.91, 1.12, 0.89, 1.02][i],
  };
});
function sweepTime(time) {
  const cycle = Math.floor(time / 4.36);
  const lap = time - cycle * 4.36;
  const drift = 0.075 * sin(cycle * 2.39);
  return { time, cycle, lap, progress: (lap - 0.46) / (1 + drift) };
}
function sunlight({ time, cycle, lap, progress }, i) {
  if (reduced()) return 0.56;
  const d = progress - facets[i].delay;
  const width = (d < 0 ? 0.44 : 0.67) * (0.94 + 0.09 * sin(i * 4.7 + cycle));
  const opening = ease(1 - abs(d) / (width * 1.55));
  return (
    ease(lap / 0.32) *
    opening *
    (0.935 + 0.045 * cos(time * 5.1 - i * 1.8) + 0.02 * sin(time * 9.7 - i))
  );
}
function sunOnGlass(view, t, focused = false, visibility = null) {
  const still = reduced();
  const wake = still ? 1 : ease(t / 0.45);
  const sweep = sweepTime(t);
  g.save();
  g.globalCompositeOperation = "lighter";
  if (focused && !still) {
    // The narrow reflection follows the actual chipped lip, not the ideal stroke.
    g.save();
    g.translate(view.x, view.y);
    g.scale(view.s, view.s);
    g.lineCap = "round";
    for (let j = 1; j < fractureLine.length; j++) {
      const a = fractureLine[j - 1],
        b = fractureLine[j];
      const incidence =
        1 - abs(sweep.progress - delayAt(mix(a, b, 0.5))) / 0.31;
      if (incidence <= 0) continue;
      g.globalAlpha =
        ease(incidence) *
        wake *
        (0.65 + 0.25 * sin(13.9 * j)) *
        (visibility ? visibility(a) : 1);
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...b);
      g.lineWidth = 5.5;
      g.strokeStyle = "#daeaff27";
      g.stroke();
      g.lineWidth = 1.6;
      g.strokeStyle = "#fff5de";
      g.stroke();
    }
    g.restore();
  }
  for (const [i, p] of lamps.entries()) {
    const { size, angle } = facets[i];
    const strength = sunlight(sweep, i);
    const radius = Math.max(10, Math.min(60, view.s * 34)) * size;
    const base = still ? 1 : ease((t - facets[i].delay + 0.12) / 0.56);
    const shine = wake * (base * 0.22 + strength * 0.78);
    g.save();
    if (visibility) g.globalAlpha *= visibility(p);
    g.translate(...view.point(p));
    g.rotate(angle);
    if (!focused) {
      // No line between glints until vision is repaired.
      light("gray", 0, 0, radius * 2.25, shine * 0.19, 0.81);
      light("gray", 0, 0, radius, shine * 0.46, 0.91);
      light("gray", 0, 0, radius * 0.48, shine * 0.62, 0.78);
      light("gray", 0, 0, radius * 0.94, strength * 0.13 * wake, 0.24);
    } else {
      light("gray", 0, 0, radius * 0.75, shine * 0.29, 0.58);
      light("gray", 0, 0, radius * 0.64, shine * 0.69, 0.11);
      light("gray", 0, 0, radius * 0.21, shine * 0.92, 0.64);
    }
    g.restore();
  }
  g.restore();
}
