// 共用描摹轮廓。只缓存局部坐标下的路径，允许镜头缩放和不同画布复用。
const [drawPlant, drawButterfly] = (() => {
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
  function grain(count, size, metal = false) {
    const p = new Path2D();
    let seed = 731;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      const s = size * (0.12 + random() ** 3);
      p.rect(
        (random() - 0.5) * (metal ? 150 : 200),
        random() * 214 - 107,
        metal ? s * 22 : s,
        s * 0.62,
      );
    }
    return p;
  }
  const pores = grain(3600, 1.2),
    flecks = grain(950, 2.1),
    scratches = grain(1100, 0.46, true);
  const tint = (f, r, green, b, a = 1) => {
    const gray = 0.23 * r + 0.68 * green + 0.09 * b;
    const mix = (v) => Math.round(gray + (v - gray) * f);
    return `rgba(${mix(r)},${mix(green)},${mix(b)},${a})`;
  };
  const smooth = (x) => ease(clamp(x));
  const ribs = new Path2D(),
    branches = new Path2D(),
    folds = new Path2D();
  for (let i = 0; i < 10; i++) {
    const y = 91 - i * 17.7,
      k = 1.1 - 0.23 * sin(i * 0.57);
    ribs.moveTo(0, y);
    ribs.bezierCurveTo(12, y - 17, 39, y - 16 * k, 63, y - 62 * k);
    folds.moveTo(0, y);
    folds.bezierCurveTo(12, y - 17, 39, y - 16 * k, 63, y - 62 * k);
    folds.quadraticCurveTo(38, y - 9 * k, 0, y);
    for (let j = 1; j < 9; j++) {
      const u = j / 10,
        v = 1 - u;
      const x = u * (36 * v * v + u * (117 * v + 63 * u));
      const z = y - u * (51 * v * v + k * u * (48 * v + 62 * u));
      branches.moveTo(x, z);
      branches.quadraticCurveTo(x + 5, z - 7, x + 6 + sin(i + j) * 2, z - 15);
      branches.moveTo(x, z);
      branches.quadraticCurveTo(x + 5, z + 1, x + 13, z - 3);
    }
  }
  let blade;
  const midrib = path("M0 -100 Q-1 -10 -2.5 95 L0 101 L2.3 95 Q.6 0 0 -100Z");
  function leaf(color, small) {
    blade ||= outline(shape(4));
    const sap = smooth(color * 5),
      green = smooth((color - 0.14) / 0.66);
    g.save();
    g.clip(blade);
    // 颜色沿中脉向两缘展开，保留叶面两侧不同的逆光亮度。
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      const skin = g.createLinearGradient(0, 0, 57, 0);
      for (let j = 0; j <= 12; j++) {
        const u = j / 12,
          glow = sin(u * PI) * 24 + (side > 0 ? 31 : 0);
        const amount = smooth((color - 0.14 - 0.44 * u) / 0.22);
        skin.addColorStop(
          u,
          tint(
            amount,
            44 + glow + 44 * u,
            102 + glow + 51 * u,
            43 + glow * 0.54 + 8 * u,
          ),
        );
      }
      g.fillStyle = skin;
      g.fillRect(-0.15, -101, 65, 202);
      g.restore();
    }
    fill(
      g,
      blade,
      ramp(
        g.createLinearGradient(30, -93, -24, 93),
        tint(green, 255, 253, 165, 0.74),
        tint(green, 241, 230, 133, 0.13),
        "rgba(0,0,0,0)",
        tint(green, 5, 35, 25, 0.67),
      ),
    );
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      if (side < 0) g.translate(0, 4);
      fill(g, folds, "#ffffff12");
      line(g, ribs, "#00000022", 2.8);
      line(
        g,
        ribs,
        ramp(
          g.createLinearGradient(0, 0, 56, 0),
          tint(sap, 223, 248, 134, 0.76),
          tint(green, 220, 245, 144, 0.48),
          "#ffffff24",
        ),
        small ? 1.45 : 1.05,
      );
      if (!small) line(g, branches, "#ffffff36", 0.52);
      g.restore();
    }
    if (!small) {
      fill(g, pores, "#ffffff29");
      fill(g, flecks, "#00000014");
    }
    fill(
      g,
      midrib,
      ramp(
        g.createLinearGradient(-2, 0, 2, 0),
        tint(sap, 85, 134, 41),
        tint(sap, 194, 245, 101),
        tint(sap, 242, 255, 180),
      ),
    );
    line(g, path("M0 -98 Q.35 0 .9 98"), tint(sap, 208, 255, 124, 0.9), 1.1);
    line(
      g,
      blade,
      ramp(
        g.createLinearGradient(0, -91, 0, 100),
        "#ffffffdd",
        tint(green, 231, 247, 152, 0.8),
        "#ffffff3d",
      ),
      2.7,
    );
    g.restore();
    line(g, blade, "#00000066", 0.7);
  }
  const panel = path("M2.5 -104 H57 L71 -90 V87 L57 101 H2.5 Z");
  const seam = path("M10 -96 H54 L63 -86 V83 L53 93 H10Z");
  function shutter() {
    g.save();
    fill(
      g,
      panel,
      ramp(
        g.createLinearGradient(4, -103, 54, 104),
        "#989898",
        "#595959",
        "#303030",
        "#494949",
        "#222",
      ),
    );
    line(g, panel, "#111", 2.5);
    line(g, panel, "#c3c3c3", 0.8);
    fill(
      g,
      seam,
      ramp(
        g.createLinearGradient(13, -80, 74, 48),
        "#373737",
        "#575757",
        "#333",
        "#232323",
      ),
    );
    line(g, seam, "#1a1a1a", 2);
    g.translate(0, 0.9);
    line(g, seam, "#ffffff4a", 0.75);
    g.translate(0, -0.9);
    g.save();
    g.clip(panel);
    fill(g, scratches, "#ffffff1c");
    fill(g, flecks, "#00000025");
    g.restore();
    g.fillStyle = ramp(
      g.createLinearGradient(2, 0, 8, 0),
      "#151515",
      "#a4a4a4",
      "#393939",
    );
    g.fillRect(2, -104, 6, 205);
    for (const y of [-81, 78]) {
      for (const x of [20, 52]) {
        oval(g, x, y + 0.6, 4.1, 4.1, "#ffffff4d");
        oval(g, x, y, 4, 4, "#141414");
        oval(
          g,
          x,
          y,
          2.9,
          2.9,
          ramp(
            g.createLinearGradient(x - 1, y - 3, x + 1, y + 3),
            "#ccc",
            "#666",
            "#222",
          ),
        );
        g.save();
        g.translate(x, y);
        g.rotate(x + y);
        g.fillStyle = "#191919";
        g.fillRect(-2.1, -0.55, 4.2, 1.1);
        g.restore();
      }
    }
    for (let y = -18; y <= 18; y += 9) {
      g.fillStyle = "#606060";
      g.fillRect(37, y + 1, 23, 3);
      g.fillStyle = "#181818";
      g.fillRect(37, y, 23, 3);
    }
    g.restore();
  }
  const petal = path(
    "M0 1 C-7 -6 -18 -24 -6 -31 Q-3 -33 0 -31 Q6 -35 10 -27 C15 -17 5 -3 0 1Z",
  );
  function flower(f, bloom) {
    g.save();
    g.translate(116, -21);
    g.rotate(0.22);
    const opening = smooth(bloom),
      pollen = smooth((bloom - 0.34) / 0.65);
    oval(g, 0, 2, 6, 7, tint(f, 79, 108, 41));
    for (let i = 0; i < 10; i++) {
      const front = i >= 5,
        a = smooth((bloom - (front ? 0.16 : 0)) / (front ? 0.84 : 0.88));
      const theta = ((i % 5) - 2 + (front ? 0.5 : 0)) * 1.257;
      g.save();
      g.rotate(theta * (0.095 + 0.905 * a));
      g.scale(
        0.36 + 0.68 * a,
        (0.56 + 0.48 * a) * (front ? 0.8 : 1) + 0.045 * sin(i * 9),
      );
      fill(
        g,
        petal,
        ramp(
          g.createLinearGradient(-3, 1, 4, -32),
          tint(f, 128, 55, 12),
          tint(f, 246, 148, 25),
          tint(f, 255, front ? 218 : 191, 72),
          tint(f, 255, 245, 171),
        ),
      );
      line(g, petal, "#ffffff63", 0.7);
      line(
        g,
        path("M0 0 Q-6 -15 -5 -26 M0 0 Q4 -11 6 -24 M0 0 Q-1 -13 1 -29"),
        "#ffffff47",
        0.65,
      );
      g.restore();
    }
    g.save();
    g.scale(1, 1 - opening * 0.84);
    fill(
      g,
      path("M0 6 Q-8 1 -8 -10 Q-4 -8 0 -3 Q5 -6 8 -13 Q8 2 0 6"),
      tint(f, 116, 149, 52),
    );
    g.restore();
    if (pollen > 0) {
      g.scale(pollen, pollen);
      oval(g, 0, 0, 8, 7, tint(f, 130, 59, 10));
      for (let i = 0; i < 43; i++) {
        const d = 1.16 * Math.sqrt(i),
          a = i * 2.4;
        oval(
          g,
          d * cos(a),
          d * sin(a) - 1,
          1.1,
          1.35,
          tint(f, 241, 154 + 64 * cos(a), 42),
          a,
        );
      }
    }
    g.restore();
  }
  function drawPlant(t, stage, color = 0, bloom = 0) {
    g.save();
    g.lineJoin = "round";
    g.lineCap = "round";
    const f = smooth((color - 0.52) / 0.48),
      wind = reduced() ? 0 : sin(t * 1.45) * 0.042;
    const turn =
      stage === 4 && !reduced()
        ? 1 - 0.96 * smooth((cos(t * 0.85 + 2) - 0.45) / 0.48)
        : 1;
    function stem(d, width) {
      const p = path(d),
        paint = (r, v, b) =>
          ramp(
            g.createLinearGradient(0, 138, 0, 208),
            tint(f, r, v, b),
            tint(f, r, v, b, 0),
          );
      line(g, p, paint(29, 53, 31), width);
      line(g, p, paint(105, 137, 54), width * 0.68);
      g.save();
      g.translate(width * 0.19, 0);
      line(g, p, paint(198, 207, 109), width * 0.21);
      g.restore();
    }
    // A continuous stem descends behind the sill, even in portrait crops.
    const stalk = path("M-1 112 Q-14 163 -7 230 C0 308 -45 450 -8 650");
    line(g, stalk, tint(f, 16, 33, 24), 8.2);
    line(
      g,
      stalk,
      ramp(
        g.createLinearGradient(0, 112, 0, 308),
        tint(f, 135, 157, 67),
        tint(f, 55, 88, 38),
        tint(f, 18, 30, 21),
      ),
      5.6,
    );
    line(
      g,
      path("M-3 113 Q-16 163 -9 230"),
      tint(f, 200, 221, 132, 0.46),
      1.15,
    );
    stem("M-9 204 Q-11 135 0 96", 7);
    stem("M-9 174 C33 98 87 151 116 -18", 3.6);
    flower(f, bloom);
    for (const [x, y, s, a] of [
      [-101, 22, 0.51, -0.55],
      [111, 66, 0.47, 0.64],
      [-79, 122, 0.39, -1.15],
    ]) {
      const angle = a * turn + wind * cos(a * 5);
      const bx = x - sin(angle) * 99 * s,
        by = y + cos(angle) * 99 * s;
      stem(`M-8 166 Q${bx * 0.86} ${by + 42} ${bx} ${by}`, 4);
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.scale(s, s);
      leaf(f, true);
      g.restore();
    }
    leaf(color, false);
    if (stage === 4) shutter();
    g.restore();
  }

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
  function drawButterfly(ctx, x, y, r, spread = 1, angle = 0) {
    if (!(r > 0)) return;
    if (!wings) prepareWings();
    const c = ctx,
      s = clamp(spread);
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(r / 100, r / 100);
    c.lineJoin = "round";
    c.lineCap = "round";
    c.save();
    c.scale(0.085 + 0.915 * s, 1);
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
    c.restore();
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
  return [drawPlant, drawButterfly];
})();
