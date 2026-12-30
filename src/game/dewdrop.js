// Window creeper. All paths are in room pixels; the last blade flexes about its petiole.
const drawDew = (() => {
  const stem = new Path2D(
    "M685 410 C687 450 666 460 666 490 C666 510 668 521 656 531 " +
      "C669 522 668 508 668 490 C668 461 690 448 687 410 Z",
  );
  const shoots = new Path2D(
    "M686 413 C688 451 667 460 667 490 Q669 522 656 531 " +
      "M682 442 Q679 449 671 450 M675 460 Q672 469 681 474 " +
      "M667 490 Q664 492 656 491 M667 511 Q669 520 677 522",
  );
  const blade = new Path2D(
    "M0 0 C-8 -7 -26 -4 -36 6 C-47 16 -45 27 -52 38 " +
      "C-45 31 -37 30 -29 26 Q-17 20 -14 16 C-7 12 1 9 0 0 Z",
  );
  const fold = new Path2D("M0 0 C-22 5 -41 15 -52 38 Q-35 16 -15 12 Q-4 9 0 0");
  const midrib = new Path2D("M0 0 C-22 5 -41 15 -52 38");
  const veins = new Path2D(
    "M-10 3 Q-17 1 -24 2 M-20 7 Q-27 6 -34 8 M-32 14 Q-38 14 -42 18 " +
      "M-13 4 Q-15 10 -20 15 M-24 9 Q-26 16 -32 21 M-35 17 Q-36 22 -40 26",
  );
  const rim = new Path2D("M-2 -1 C-12 -7 -27 -3 -36 6 Q-43 12 -45 21");

  return function drawDew(g, age, tone) {
    const t = reduced() ? 3.65 : age;
    const release = 4.12,
      flight = Math.max(0, t - release);
    const growth = ease(t / release),
      pull = ease((t - 3.52) / 0.6);
    const load = 3 * growth + 1.5 * pull;
    const bend =
      load *
      cos(25 * flight) *
      Math.exp(-9 * flight) *
      (1 - ease(flight / 0.58));
    const gray = (edge, value, alpha = 1) => {
      const k = Math.round(edge + (value - edge) * tone);
      return `rgba(${k},${k},${k},${alpha})`;
    };
    function line(path, color, width) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke(path);
    }
    function leaf(x, y, sx, sy, angle, flex = 0) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.transform(sx, -flex / 52, 0, sy, 0, 0);
      const shade = g.createLinearGradient(-26, -5, -17, 28);
      shade.addColorStop(0, gray(3, 105));
      shade.addColorStop(0.46, gray(0, 51));
      shade.addColorStop(1, gray(0, 25));
      g.fillStyle = shade;
      g.fill(blade);
      g.fillStyle = gray(8, 23, 0.58);
      g.fill(fold);
      line(blade, gray(143, 43), 1.25);
      line(veins, gray(85, 151, 0.46), 0.8);
      line(midrib, gray(166, 143, 0.82), 1.05);
      line(rim, gray(203, 184, 0.85), 1.1);
      g.restore();
    }

    g.save();
    g.lineCap = g.lineJoin = "round";
    g.fillStyle = gray(48, 48);
    g.fill(stem);
    line(shoots, gray(173, 151), 1.15);
    leaf(671, 450, 0.45, 0.36, 0.37);
    leaf(681, 474, -0.48, 0.54, 0.14);
    leaf(656, 491, 0.67, 0.53, 0.19);
    leaf(677, 522, -0.46, 0.62, 0.32);
    leaf(656, 531, 1, 1, 0, bend);

    // The tip stays on x=604. Freeze its loaded height at separation, not during recoil.
    const radius = 1.15 + 4.25 * Math.sqrt(growth);
    const stretch = pull * (1 - ease(flight / 0.09));
    const top = 1 + 1.08 * stretch;
    const startY = 569 + load + radius * (1 + 1.08 * pull);
    const u = flight / (4.7 - release);
    const y = startY + (804 - startY) * u * u;
    g.translate(604, y);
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
    // The high window and its inverted reflection in the lower meniscus.
    g.fillStyle = "#fff";
    g.beginPath();
    g.ellipse(0.38, -0.39, 0.18, 0.29, -0.56, 0, T);
    g.fill();
    g.beginPath();
    g.arc(0, 0, 0.72, 0.51 * PI, 0.8 * PI);
    g.lineWidth = 0.19;
    g.strokeStyle = "#fff";
    g.stroke();
    g.restore();
  };
})();
