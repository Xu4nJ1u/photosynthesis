// One leaf throughout the story. In room coordinates the petiole is (656,531)
// and the tip sheds its drop at x=604. Both the renderer and the pen use this rim.
const dewPose = [630, 550, 32];
const dewRim = (() => {
  const points = [[0, 0]];
  function curve(b, c, d) {
    const a = points.at(-1);
    for (let i = 1; i <= 24; i++) {
      const t = i / 24,
        u = 1 - t;
      points.push(
        [0, 1].map(
          (k) =>
            u ** 3 * a[k] +
            3 * u * u * t * b[k] +
            3 * u * t * t * c[k] +
            t ** 3 * d[k],
        ),
      );
    }
  }
  curve([-8, -7], [-26, -4], [-36, 6]);
  curve([-47, 16], [-45, 27], [-52, 38]);
  curve([-45, 31], [-37, 30], [-29, 26]);
  curve([-21, 22], [-17, 19], [-14, 16]);
  curve([-7, 12], [1, 9], [0, 0]);
  return points;
})();
function dewFlex(age) {
  const t = reduced() ? 3.65 : age;
  const flight = Math.max(0, t - 4.12);
  const load = 3 * ease(t / 4.12) + 1.5 * ease((t - 3.52) / 0.6);
  return (
    load * cos(25 * flight) * Math.exp(-9 * flight) * (1 - ease(flight / 0.58))
  );
}
// Only moving objects retain past exposures. Sample their earlier room poses,
// not the last screen frame: panning and zooming must never smear the room.
function afterimages(g, time, interval, pose, paint, resolved, opacity) {
  if (reduced()) return;
  const current = pose(time);
  for (let i = 3; i > 0; i--) {
    const past = pose(time - i * interval);
    if (!past) continue;
    const strength =
      ease(distance(current, past) / 8) * (1 - (resolved?.(past) ?? 0));
    if (strength < 0.005) continue;
    g.save();
    g.globalAlpha *= (opacity * strength * (4 - i)) / 3;
    paint(past);
    g.restore();
  }
}
const drawDew = (() => {
  const stem = new Path2D(
    "M685.6 394 C685.4 404 685.65 413 685.55 417 C685.2 444 666 462 666 490 C666 510 668 521 656 531 C669 522 668 508 668 490 C668 463 687.6 445 687.05 417 Q686.95 404 686.6 394Z",
  );
  const shoots = new Path2D(
    "M686.36 394 Q686.5 405 686.35 417 C686 444 667 462 667 490 Q669 522 656 531 M681.44 441 Q678 448 671 450 M673.7 460 Q672 469 681 474 M666.35 511 Q669 520 677 522",
  );
  const blade = new Path2D();
  for (const p of dewRim) blade.lineTo(...p);
  blade.closePath();
  const fold = new Path2D("M0 0 C-22 5 -41 15 -52 38 Q-35 16 -15 12 Q-4 9 0 0");
  const midrib = new Path2D("M0 0 C-22 5 -41 15 -52 38");
  const veins = new Path2D(
    "M-10 3 Q-17 1 -24 2 M-20 7 Q-27 6 -34 8 M-32 14 Q-38 14 -42 18 M-13 4 Q-15 10 -20 15 M-24 9 Q-26 16 -32 21 M-35 17 Q-36 22 -40 26",
  );
  const rim = new Path2D("M-2 -1 C-12 -7 -27 -3 -36 6 Q-43 12 -45 21");
  const threads = new Path2D(
    "M-6 2 Q-12 1 -14 -2 M-16 5 L-22 4 -27 1 M-27 10 Q-30 8 -38 10 M-35 18 L-42 21 -45 25 M-8 2 Q-9 8 -14 14 M-19 6 Q-20 12 -27 19 M-29 12 Q-30 16 -38 25 M-40 21 L-42 28",
  );
  const specks = new Path2D();
  for (let i = 1; i < 245; i++)
    specks.rect(
      -52 * abs(sin(i * 4.37)),
      -5 + 44 * abs(sin(i * 17.63)),
      0.21 + 0.31 * abs(cos(i)),
      0.32,
    );

  // A small train of dust crosses the window from right to left. Two short,
  // tapering catches of light ride the same current, behind the leaves.
  function breeze(g, phase, power, resolved) {
    if (power <= 0 || reduced()) return;
    g.save();
    g.globalCompositeOperation = "lighter";
    const track = (u, lane) => [
      897 - 410 * u,
      450 + lane + 50 * u + 12 * sin(8 * u + lane * 0.045) + 7 * sin(13 * u),
    ];
    for (let i = 0; i < 2; i++) {
      const u = (phase - 0.29 * i) / 2.65;
      if (u <= 0 || u >= 1) continue;
      const lane = i ? 26 : -7;
      const p = track(u, lane),
        [x] = p;
      // The long silver streak is a sensor artefact, not an object in the air.
      const blur = 1 - (resolved?.(p) ?? 0);
      if (blur <= 0) continue;
      const len = (i ? 56 : 86) * blur;
      const glimmer = g.createLinearGradient(x, 0, x + len, 0);
      glimmer.addColorStop(0, "#ffffff00");
      glimmer.addColorStop(0.21, "#ffffff66");
      glimmer.addColorStop(0.57, "#ffffff24");
      glimmer.addColorStop(1, "#ffffff00");
      g.globalAlpha = power * blur * sin(PI * u) ** 2 * (i ? 0.62 : 0.85);
      g.strokeStyle = glimmer;
      g.lineWidth = i ? 0.7 : 1.05;
      g.beginPath();
      for (let j = 0; j <= 24; j++)
        g.lineTo(...track(u - (j * len) / (24 * 410), lane));
      g.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const u = (phase - 0.52 * (1 + sin(19 * i))) / (2.1 + 0.46 * cos(3 * i));
      if (u <= 0 || u >= 1) continue;
      const [x, y] = track(u, 47 * sin(51 * i) + 15 * cos(5 * i));
      g.globalAlpha =
        power * sin(PI * u) ** 2 * (0.43 + 0.24 * cos(i * 17 + u * 7));
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(
        x,
        y,
        1.1 + 0.72 * sin(i * 2),
        0.51 + 0.27 * cos(i * 3),
        -0.25 + 0.42 * sin(6 * u),
        0,
        T,
      );
      g.fill();
    }
    g.restore();
  }

  return function drawDew(
    g,
    age,
    tone,
    {
      wind = 0,
      time = 0,
      foliage = 0,
      front = null,
      resolved = null,
      hint = wind,
      gustAge = -1,
    } = {},
  ) {
    const t = reduced() ? 3.65 : age;
    const flight = Math.max(0, t - 4.12),
      growth = ease(t / 4.12),
      pull = ease((t - 3.52) / 0.6);
    const bend = dewFlex(t);
    const phase = time % 5.6;
    // Sample the same oscillation for the blade and its earlier exposures.
    // A stronger gust travels down the stem just after the repair.
    const gust = (delay) => {
      if (reduced()) return 0;
      const t = phase - delay;
      const usual =
        ease((t - 0.66) / 1.14) * (1 - ease((t - 1.92) / 1.62)) -
        0.12 * ease((t - 2.97) / 0.72) * (1 - ease((t - 3.7) / 1.05));
      const a = gustAge - delay;
      const surge = ease((a - 0.24) / 0.85) * (1 - ease((a - 1.2) / 1.35));
      return wind * (usual + (1.14 - usual) * surge);
    };
    const sway = 2 * gust(0.16) - 1;
    const light = hint * (reduced() ? 0.86 : 0.76 - 0.24 * sway);
    const color = (edge, gray, rgb, level = foliage, alpha = 1) => {
      const value = edge + (gray - edge) * tone;
      return `rgba(${rgb.map((v) => Math.round(value + (v - value) * level)).join(",")},${alpha})`;
    };
    // The stem and leaves share a palette; only the backlit edges are lighter.
    const shadeGreen = [49, 93, 36],
      bladeGreen = [88, 150, 55];
    const sunGreen = [148, 200, 75],
      veinGreen = [195, 233, 112];
    const gray = (edge, value, alpha = 1) =>
      color(edge, value, [0, 0, 0], 0, alpha);
    function line(path, paint, width) {
      g.strokeStyle = paint;
      g.lineWidth = width;
      g.stroke(path);
    }
    function leaf(x, y, sx, sy, angle, main = false) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.transform(sx, main ? -bend / 52 : 0, 0, sy, 0, 0);
      const sun = main ? light : 0;
      const shade = g.createLinearGradient(-26, -5, -17, 28);
      shade.addColorStop(0, color(3, 105 + 110 * sun, sunGreen));
      shade.addColorStop(0.46, color(0, 51 + 83 * sun, bladeGreen));
      shade.addColorStop(1, color(0, 25 + 39 * sun, shadeGreen));
      g.fillStyle = shade;
      g.fill(blade);
      g.fillStyle = color(8, 23, [33, 77, 39], foliage, 0.58);
      g.fill(fold);
      line(blade, color(143, 43 + 155 * sun, shadeGreen), 1.25);
      line(veins, color(85, 151 + 85 * sun, veinGreen, foliage, 0.46), 0.8);
      line(midrib, color(166, 143 + 94 * sun, veinGreen, foliage, 0.82), 1.05);
      line(rim, color(203, 184 + 70 * sun, veinGreen, foliage, 0.85), 1.1);
      if (main) {
        g.clip(blade);
        if (foliage) {
          line(threads, "#d2e98698", 0.47);
          line(blade, "#ddf58796", 1.35);
        }
        if (sun > 0) {
          line(threads, `rgba(255,255,255,${sun * 0.46})`, 0.43);
          const sweep = -6 - 42 * (0.5 + 0.5 * sway);
          const sheen = g.createLinearGradient(sweep - 12, 0, sweep + 12, 0);
          sheen.addColorStop(0, "#ffffff00");
          sheen.addColorStop(0.52, `rgba(255,255,255,${sun * 0.28})`);
          sheen.addColorStop(1, "#ffffff00");
          g.fillStyle = sheen;
          g.fill(blade);
          line(blade, sheen, 3);
        }
        g.fillStyle = "#16161635";
        g.fill(specks);
      }
      g.restore();
    }
    g.save();
    g.lineCap = g.lineJoin = "round";
    breeze(g, phase, wind, resolved);
    // Keep the target leaf readable. Only the moving neighbours leave echoes,
    // pivoting at the real petiole rather than translating a whole vine.
    function swayingLeaf(base, sx, sy, angle, swing, delay) {
      function pose(offset) {
        const [x, y] = base(-offset);
        const a = angle + swing * gust(delay - offset);
        return [
          x - 52 * sx * cos(a) - 38 * sy * sin(a),
          y - 52 * sx * sin(a) + 38 * sy * cos(a),
          x,
          y,
          a,
        ];
      }
      if (wind)
        afterimages(
          g,
          0,
          0.105,
          pose,
          ([, , x, y, a]) => {
            g.translate(x, y);
            g.rotate(a);
            g.scale(sx, sy);
            g.fillStyle = color(63, 116, bladeGreen);
            g.fill(blade);
            line(rim, color(220, 235, veinGreen), 1.5);
          },
          resolved,
          0.31,
        );
      const [, , x, y, a] = pose(0);
      leaf(x, y, sx, sy, a);
    }
    // Overlap the last 23 pixels of the photographed vine. Its narrow amber
    // edge at (686,416) becomes a shaded green stem below the window.
    function stemTint(edge, mono, leafColor, original) {
      const paint = g.createLinearGradient(0, 394, 0, 470);
      paint.addColorStop(0, color(edge, mono, original, foliage, 0));
      paint.addColorStop(0.2, color(edge, mono, original, foliage, 0.48));
      paint.addColorStop(0.29, color(edge, mono, original));
      paint.addColorStop(
        0.57,
        color(
          edge,
          mono * 0.89,
          original.map((v, i) => 0.55 * v + 0.45 * leafColor[i]),
        ),
      );
      paint.addColorStop(1, color(edge, edge === 48 ? 43 : 121, leafColor));
      return paint;
    }
    function drawVine() {
      const stemShadow = stemTint(48, 136, shadeGreen, [142, 134, 96]);
      const stemLight = stemTint(173, 172, sunGreen, [170, 164, 124]);
      g.fillStyle = stemShadow;
      g.fill(stem);
      line(shoots, stemLight, 1.1);
      // Fixed-length petiole, attached to the same node in every chapter.
      const joint = (ago) => {
        const theta = 0.47 + 0.29 * gust(0.05 + ago);
        return [667 - 26 * cos(theta), 490 + 26 * sin(theta)];
      };
      const [jointX, jointY] = joint(0);
      const petiole = new Path2D();
      petiole.moveTo(667, 490);
      petiole.quadraticCurveTo(654, 489 + 5 * gust(0), jointX, jointY);
      line(petiole, stemShadow, 2.15);
      line(petiole, stemLight, 0.9);
      swayingLeaf(() => [671, 450], 0.45, 0.36, 0.37, -0.18, 0.03);
      swayingLeaf(() => [681, 474], -0.48, 0.54, 0.14, 0.24, -0.09);
      swayingLeaf(() => [677, 522], -0.46, 0.62, 0.32, 0.16, 0.23);
      leaf(656, 531, 1, 1, 0, true);
      g.save();
      const overlap = clamp(gust(0.16));
      if (overlap) {
        g.shadowColor = `rgba(0,0,0,${0.42 * overlap})`;
        g.shadowBlur = 3 * g.getTransform().a;
        g.shadowOffsetY = 2 * g.getTransform().a;
      }
      swayingLeaf(joint, 0.67, 0.53, 0.19, -1.13, 0.16);
      g.restore();
    }
    // The animated plant is drawn in room coordinates, clipped by the same
    // travelling front as the photo. Neither the stem nor the tips lead it.
    if (front) {
      for (const inside of [false, true]) {
        g.save();
        g.beginPath();
        if (!inside) g.rect(0, 0, 1440, 900);
        const [x, y] = front.center;
        g.moveTo(x + front.crest, y);
        g.arc(x, y, front.crest, 0, T);
        g.clip("evenodd");
        foliage = inside ? 1 : 0;
        drawVine();
        g.restore();
      }
    } else drawVine();

    // Preserve the original trajectory and droplet size across chapters.
    const radius = 1.15 + 4.25 * Math.sqrt(growth);
    const startY = 569 + 3 * growth + 1.5 * pull + radius * (1 + 1.08 * pull);
    function dropAt(seconds) {
      if (seconds < 0) return null;
      const u = seconds / (dropPeriod - 4.12);
      return [604, startY + (fallPoint[1] - startY) * u * u, seconds];
    }
    function drawDrop([x, y, seconds]) {
      const stretch = pull * (1 - ease(seconds / 0.09));
      const top = 1 + 1.08 * stretch;
      g.translate(x, y);
      g.scale(radius * (1 - 0.11 * stretch), radius);
      const neck = 0.56 - 0.51 * stretch;
      g.beginPath();
      g.moveTo(0, -top);
      g.bezierCurveTo(neck, -top, 1, -0.56, 1, 0);
      g.bezierCurveTo(1, 1.34, -1, 1.34, -1, 0);
      g.bezierCurveTo(-1, -0.56, -neck, -top, 0, -top);
      const water = g.createLinearGradient(0, -top, 0, 1);
      water.addColorStop(0, gray(68, 176));
      water.addColorStop(0.58, gray(5, 35, 0.9));
      water.addColorStop(1, gray(109, 214));
      g.fillStyle = water;
      g.fill();
      g.lineWidth = 0.95 / radius;
      g.strokeStyle = gray(241, 221);
      g.stroke();
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(0.38, -0.39, 0.18, 0.29, -0.56, 0, T);
      g.fill();
      g.beginPath();
      g.arc(0, 0, 0.72, 0.51 * PI, 0.8 * PI);
      g.lineWidth = 0.19;
      g.strokeStyle = "#fff";
      g.stroke();
    }
    if (flight > 0)
      afterimages(g, flight, 0.035, dropAt, drawDrop, resolved, 0.35);
    drawDrop(dropAt(flight));
    g.restore();
  };
})();
