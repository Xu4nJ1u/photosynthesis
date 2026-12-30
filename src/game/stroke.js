function line(list, warp, alpha) {
  if (list.length < 2 || alpha <= 0) return;
  g.save();
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = alpha;
  g.beginPath();
  // Keep the approved radial attraction curve and its original timing.
  for (const [x, y] of list) {
    const k = 1 - warp + warp / Math.max(0.001, hypot(x, y));
    g.lineTo(R * x * k, R * y * k);
  }
  for (const [width, col] of [
    [26, "#2486aa0b"],
    [17, "#20b8d512"],
    [10, "#34e2fe1b"],
    [5, "#77ffed39"],
    [2.65, "#c8fff2ec"],
  ]) {
    g.strokeStyle = col;
    g.lineWidth = width;
    g.stroke();
  }
  g.restore();
}
