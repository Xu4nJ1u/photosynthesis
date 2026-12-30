function blades(open) {
  // Use one screen-space radius, including the edge shadow at the farthest corner.
  const reach =
    hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + R * 0.05 + 2;
  const radius = reach * open;
  const turn = -0.18 + 0.72 * open;
  const point = (r, a) => [r * cos(a), r * sin(a)];
  // Fixed CSS-pixel depths travel with the blades and taper down at closure.
  const depths = [2.2, 1.6, 2.5, 1.9, 2.3, 1.5, 2.6, 1.8];
  const scale = Math.min(1, radius / 100);
  const tangent = ([x, y], a, d) => [x - d * sin(a), y + d * cos(a)];
  const joints = nodes.map((a, i) => {
    const angle = a + turn;
    const depth = depths[i] * scale;
    const tip = point(radius - depth, angle);
    // Match the circle's tangent at both shoulders of each shallow dip.
    // The longer side follows the sweep of the overlapping blade.
    const flank = (span) => {
      const edge = angle + (radius > 0 ? span / radius : 0);
      const anchor = point(radius, edge);
      const handle = span * 0.36;
      return {
        edge,
        anchor,
        atTip: tangent(tip, angle, handle),
        atEdge: tangent(anchor, edge, -handle),
      };
    };
    return {
      tip,
      rim: point(radius, angle),
      leading: flank(-5.5 * depth),
      trailing: flank(2.2 * depth),
      shoulder: point(radius + reach * 0.42, angle - 0.77),
      end: point(reach * 2.5, angle - 0.95),
    };
  });
  // Walk both outlines backwards so the clip and fill use identical curves.
  const innerEdge = (path, b, a) => {
    const start = b.leading;
    const end = a.trailing;
    path.bezierCurveTo(...start.atTip, ...start.atEdge, ...start.anchor);
    path.arc(0, 0, radius, start.edge, end.edge, true);
    path.bezierCurveTo(...end.atEdge, ...end.atTip, ...a.tip);
  };
  const gap = new Path2D();
  gap.moveTo(...joints[0].tip);
  for (let i = joints.length - 1; i >= 0; i--) {
    const a = joints[i];
    const b = joints[(i + 1) % joints.length];
    // The far ends are always offscreen. The shared seams sit entirely in shadow.
    g.beginPath();
    g.moveTo(...a.tip);
    // Keep the curved seams outside the rim even at nearly full opening.
    g.lineTo(...a.rim);
    g.quadraticCurveTo(...a.shoulder, ...a.end);
    g.lineTo(...b.end);
    g.quadraticCurveTo(...b.shoulder, ...b.rim);
    g.lineTo(...b.tip);
    innerEdge(g, b, a);
    innerEdge(gap, b, a);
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
  for (const { tip, rim, shoulder, end } of joints) {
    g.beginPath();
    g.moveTo(...tip);
    g.lineTo(...rim);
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
