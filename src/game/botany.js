// 蝴蝶描摹轮廓。只缓存局部坐标下的路径，允许镜头缩放和不同画布复用。
const drawButterfly = (() => {
  const path = (d) => new Path2D(d);
  function ramp(gradient, ...colors) {
    colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
    return gradient;
  }
  function fill(c, p, paint) {
    c.fillStyle = paint;
    c.fill(p);
  }
  function line(c, p, paint, width) {
    c.strokeStyle = paint;
    c.lineWidth = width;
    c.stroke(p);
  }
  function oval(c, x, y, rx, ry, paint, a = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, a, 0, T);
    c.fillStyle = paint;
    c.fill();
  }
  function outline(points) {
    const p = new Path2D();
    for (const [x, y] of points) p.lineTo(x * 100, y * 100);
    p.closePath();
    return p;
  }
  // 固定在表面的颗粒，镜头移动时不重新采样。
  function grain(count, size) {
    const p = new Path2D();
    let seed = 731;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      const s = size * (0.12 + random() ** 3);
      p.rect((random() - 0.5) * 200, random() * 214 - 107, s, s * 0.62);
    }
    return p;
  }
  const pores = grain(3600, 1.2),
    flecks = grain(950, 2.1);

  // 从胸部向双翼外缘取交点，斑点与翅脉随标准轮廓一起收展。
  let wings, veins, marks;
  function prepareWings() {
    const pts = shape(7);
    wings = outline(pts);
    veins = new Path2D();
    marks = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 31; i++) {
        const a = -0.72 + i * 0.068,
          dx = side * cos(a),
          dy = sin(a);
        let distance = 0;
        for (let j = 1; j < pts.length; j++) {
          const [x, y] = pts[j - 1],
            u = pts[j][0] - x,
            v = pts[j][1] - y,
            cross = dx * v - dy * u;
          if (abs(cross) < 1e-8) continue;
          const t = (x * dy - y * dx) / cross;
          if (t >= 0 && t <= 1)
            distance = Math.max(distance, (100 * (x * v - y * u)) / cross);
        }
        if (distance < 25) continue;
        const x = dx * distance,
          y = dy * distance;
        if (i % 3 === 1) {
          const k = y < 0 ? -6 : 5;
          veins.moveTo(side * 2, 0);
          veins.bezierCurveTo(
            x * 0.39,
            y * 0.33 + k,
            x * 0.56,
            y * 0.58 - k,
            x,
            y,
          );
        } else marks.push([dx, dy, distance, i]);
      }
    }
  }
  const thorax = path("M-3 -13 Q-7 -9 -4 3 Q-3 24 0 32 Q3 24 4 3 Q7 -9 3 -13Z");
  function paintWings(c) {
    c.clip(wings);
    fill(
      c,
      wings,
      ramp(
        c.createRadialGradient(0, 0, 1, 0, -10, 111),
        "#742808",
        "#ec6810",
        "#ffb11d",
        "#ffe370",
        "#d95c12",
      ),
    );
    fill(
      c,
      wings,
      ramp(
        c.createLinearGradient(0, -74, 0, 70),
        "#fffbd786",
        "#ffdc4f0a",
        "#cb300042",
        "#faaf2826",
      ),
    );
    line(c, veins, "#fff09275", 3.6);
    line(c, veins, "#6a240bbb", 1.75);
    line(c, wings, "#b5470c99", 31);
    line(c, wings, "#361f1b", 22);
    for (const [dx, dy, d, i] of marks) {
      const a = Math.atan2(dy, dx);
      oval(
        c,
        dx * (d - 5),
        dy * (d - 5),
        i % 3 ? 2.6 : 1.5,
        1.45,
        "#ffedbb",
        a,
      );
      if (i % 3 === 0)
        oval(
          c,
          dx * (d - 16),
          dy * (d - 16),
          i < 9 ? 6.8 : 3.7,
          2.5,
          "#fff3a5d9",
          a,
        );
    }
    fill(c, pores, "#fff9d532");
    fill(c, flecks, "#5b120018");
    line(c, wings, "#fff4b4", 2);
  }
  // Project the two wings about separate hinges. The longitudinal axis is
  // shared with the abdomen, so pitching forward shortens all three together.
  function hingedWings(c, { forward: [x, y, z], bank, beat }) {
    const u = cos(bank),
      v = sin(bank),
      d = x * u + y * v;
    // Rotate the lateral axis from a head-on pose into the flight plane.
    const rx = u - (x * d) / (1 + z),
      ry = v - (y * d) / (1 + z),
      rz = -d;
    const nx = ry * z - rz * y,
      ny = rz * x - rx * z;
    for (const side of [-1, 1]) {
      const a = rx * cos(beat) + side * nx * sin(beat);
      const b = ry * cos(beat) + side * ny * sin(beat);
      if (abs(b * x - a * y) < 0.003) continue;
      c.save();
      c.transform(a, b, -x, -y, 0, 0);
      c.beginPath();
      c.rect(0, -110, side * 110, 220);
      c.clip();
      paintWings(c);
      c.restore();
    }
  }
  function drawButterfly(c, x, y, r, spread = 1, angle = 0, pose = null) {
    if (!(r > 0)) return;
    if (!wings) prepareWings();
    c.save();
    c.translate(x, y);
    c.scale(r / 100, r / 100);
    c.lineJoin = "round";
    c.lineCap = "round";
    if (pose) hingedWings(c, pose);
    c.rotate(angle);
    if (!pose) {
      c.save();
      c.scale(0.085 + 0.915 * clamp(spread), 1);
      paintWings(c);
      c.restore();
    }
    const length = pose ? hypot(pose.forward[0], pose.forward[1]) : 1;
    c.save();
    c.scale(1, length);
    fill(
      c,
      thorax,
      ramp(
        c.createLinearGradient(-4, 0, 4, 0),
        "#281812",
        "#92552b",
        "#2c1914",
      ),
    );
    line(c, thorax, "#261815", 1.2);
    c.restore();
    c.translate(0, 14 * (1 - length));
    oval(c, 0, -14, 4.2, 4.6, "#28170f");
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      line(c, path("M1 -15 Q4 -30 14 -37"), "#422516", 1.25);
      oval(c, 14, -37, 1.1, 2.3, "#4a2814", 0.72);
      oval(c, 2.2, -15, 1, 0.9, "#ffe8ae");
      c.restore();
    }
    c.restore();
  }
  return drawButterfly;
})();
