function blades(open) {
  // Use one screen-space radius, including the edge shadow at the farthest corner.
  const reach =
    hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + R * 0.05 + 2;
  const radius = reach * open;
  const turn = -0.18 + 0.72 * open;
  const point = (r, a) => [r * cos(a), r * sin(a)];
  const joints = nodes.map((a) => {
    const angle = a + turn;
    return {
      angle,
      tip: point(radius, angle),
      shoulder: point(radius + reach * 0.42, angle - 0.77),
      end: point(reach * 2.5, angle - 0.95),
    };
  });
  const gap = new Path2D();
  gap.arc(0, 0, radius, 0, T);
  for (const [i, a] of joints.entries()) {
    const b = joints[(i + 1) % joints.length];
    // The far ends are always offscreen. The shared seams sit entirely in shadow.
    g.beginPath();
    g.moveTo(...a.tip);
    g.quadraticCurveTo(...a.shoulder, ...a.end);
    g.lineTo(...b.end);
    g.quadraticCurveTo(...b.shoulder, ...b.tip);
    g.arc(0, 0, radius, a.angle + T / joints.length, a.angle, true);
    g.closePath();
    const shadow = g.createLinearGradient(...a.tip, ...b.shoulder);
    shadow.addColorStop(0, "#0d0d0d");
    shadow.addColorStop(0.52, "#050505");
    shadow.addColorStop(1, "#010101");
    g.fillStyle = shadow;
    g.fill();
  }
  // Catch a little gray light only on the overlap between adjacent blades.
  // Leave the opening itself unoutlined and fade the seams into the periphery.
  const seam = g.createRadialGradient(
    0,
    0,
    radius,
    0,
    0,
    radius + reach * 0.86,
  );
  seam.addColorStop(0, "#08080800");
  seam.addColorStop(0.012, "#0d0d0d");
  seam.addColorStop(0.045, "#303030");
  seam.addColorStop(0.4, "#262626");
  seam.addColorStop(1, "#16161600");
  g.save();
  g.strokeStyle = seam;
  const opacity = g.globalAlpha;
  const width = Math.max(1.25, Math.min(2.1, R * 0.009));
  for (const { tip, shoulder, end } of joints) {
    g.beginPath();
    g.moveTo(...tip);
    g.quadraticCurveTo(...shoulder, ...end);
    for (const [scale, strength] of [
      [6, 0.1],
      [2.6, 0.22],
      [1, 0.8],
    ]) {
      g.globalAlpha = opacity * strength;
      g.lineWidth = width * scale;
      g.stroke();
    }
  }
  g.restore();
  gap.closePath();
  return gap;
}
