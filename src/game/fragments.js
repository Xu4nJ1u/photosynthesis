// The first two arcs fit the cabinet and the gap between vines. The last
// one keeps the spiral's own origin so the reflection curls into the axle.
function fragmentPose(mode) {
  const [x, y] = fragmentSites[mode];
  if (mode === 2) return [x, y, 96];
  const [a, b] = fragments6[mode];
  const [cx, cy, rx, ry] = pathBox(shape(6).slice(a, b + 1));
  const r = 40 / Math.max(rx, ry);
  return [x - cx * r, y - cy * r, r];
}
function drawFragment(mode, t, attention) {
  const [start, end] = fragments6[mode];
  const [u, v] = fragmentSites[mode],
    [cx, cy, r] = fragmentPose(mode);
  const points = shape(6)
    .slice(start, end + 1)
    .map(([x, y]) => [cx - u + x * r, cy - v + y * r]);
  if (reduced()) t = 0;
  g.save();
  g.lineCap = g.lineJoin = "round";
  g.translate(u, v);
  if (mode === 0) {
    // Patches of the same abrasion catch light along the cabinet's grain.
    for (const [from, to, dx] of [
      [2, 15, 4],
      [21, 35, -4],
      [31, 53, 3],
      [51, 63, -3],
    ]) {
      g.save();
      g.translate(dx, -1);
      mark(points.slice(from, to), "#bdc7ca38", 1.1);
      g.restore();
    }
    for (const i of [6, 19, 28, 43, 45, 59]) {
      const [x, y] = points[i];
      mark(
        [
          [x - 8 - (i % 7), y + 1.6],
          [x + 4, y],
        ],
        "#cdd7d824",
        0.9,
      );
    }
    mark(points, "#76808533", 5);
    g.save();
    g.setLineDash([12, 3, 4, 2, 19, 5]);
    mark(points, "#a6b0b44e", 1.6);
    g.restore();
    const y = 47 * sin(t * 1.12),
      sheen = g.createLinearGradient(0, y - 19, 2, y + 19);
    sheen.addColorStop(0, "#d5dedf00");
    sheen.addColorStop(0.55, "#d5dedf87");
    sheen.addColorStop(1, "#d5dedf00");
    mark(points, sheen, 2.2);
    mark(points, `rgba(207,221,225,${0.09 + 0.82 * attention})`, 2.3);
  } else if (mode === 1) {
    const twig = [
      [8, -61],
      [9, -49],
      [7, -43],
      ...points.slice().reverse(),
      [23, 42],
      [25, 53],
    ];
    mark(twig, "#183123d9", 4.2);
    mark(twig, "#82a05d", 2.2);
    for (const [i, length, tilt] of [
      [3, 13, 1.15],
      [11, 19, -0.6],
      [21, 12, 1.84],
      [29, 17, -1.1],
      [37, 11, 1.24],
      [48, 18, -1.41],
      [56, 14, 0.6],
      [63, 10, -1.9],
    ]) {
      g.save();
      g.translate(...points[i]);
      g.rotate(tilt + 0.07 * sin(t * 1.7 + i));
      g.scale(length, length);
      const leaf = g.createLinearGradient(-0.25, 0, 0.28, 0);
      leaf.addColorStop(0, "#365c37");
      leaf.addColorStop(0.5, i % 2 ? "#93b855" : "#759c4b");
      leaf.addColorStop(1, "#446733");
      g.fillStyle = leaf;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-0.4, 0.28, -0.21, 0.64, 0.12, 1);
      g.bezierCurveTo(0.16, 0.66, 0.49, 0.27, 0, 0);
      g.fill();
      mark(
        [
          [0, 0],
          [0.03, 0.42],
          [0.1, 0.81],
        ],
        "#e1eb926b",
        0.055,
      );
      g.restore();
    }
    mark(points, `rgba(208,241,140,${0.15 + 0.78 * attention})`, 2.2);
  } else {
    const plate = g.createLinearGradient(33, -45, -21, 45);
    plate.addColorStop(0, "#374642");
    plate.addColorStop(0.14, "#1c3030");
    plate.addColorStop(1, "#091617");
    g.beginPath();
    g.roundRect(-44, -44, 88, 88, 5);
    g.fillStyle = plate;
    g.fill();
    g.strokeStyle = "#050e10";
    g.lineWidth = 2;
    g.stroke();
    for (const x of [-37, 37])
      for (const y of [-37, 37]) {
        ellipse(x, y, 3.1, 3.1, "#071416");
        ellipse(x, y - 0.6, 2.2, 2.2, "#59605a");
        mark(
          [
            [x - 1, y],
            [x + 1, y - 1],
          ],
          "#1a2727",
          0.9,
        );
      }
    g.save();
    g.scale(0.38, 0.38);
    fan(t, 0);
    g.restore();
    ellipse(0, 0, 41, 41, "#02191b67");
    // Only a strip of the worn grille reflects the passing blades at once.
    const angle = 1.48 * t,
      shine = g.createLinearGradient(
        -39 * cos(angle),
        -39 * sin(angle),
        39 * cos(angle),
        39 * sin(angle),
      );
    shine.addColorStop(0, "#fbd49300");
    shine.addColorStop(0.55, "#fbd49300");
    shine.addColorStop(0.71, "#fbd493ae");
    shine.addColorStop(0.85, "#fbd49300");
    mark(points, "#0e171a85", 4);
    mark(points, `rgba(242,195,119,${0.26 + 0.65 * attention})`, 2.4);
    mark(points, shine, 2.6);
  }
  g.restore();
}
