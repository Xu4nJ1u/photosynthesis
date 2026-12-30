// The room stays in screen coordinates. Only the eight occluding edges move.
const fadeStart = 0.85,
  closedAt = 1.32;
function opening(dt) {
  const go = (a, b) => ease((dt - a) / (b - a));
  if (reduced()) return go(1.4, 4.5);
  const strain = go(1.92, 2.04) * (1 - go(2.07, 2.5));
  const tremor = strain * (sin(dt * 59) + 0.45 * sin(dt * 99));
  return clamp(
    0.16 * go(1.36, 1.9) -
      0.098 * go(1.92, 2.12) +
      0.005 * tremor +
      0.035 * go(2.37, 2.58) -
      0.013 * go(2.58, 2.76) +
      0.916 * go(2.96, 5.04),
  );
}

/*BLADES*/function reveal(dt) {
  g.save();
  // Fade the completed drawing as a single layer before admitting any light.
  g.globalAlpha = ease((dt - fadeStart) / (closedAt - fadeStart));
  g.fillStyle = "#020202";
  g.fillRect(0, 0, w, h);
  if (dt < closedAt) {
    g.restore();
    return;
  }
  const open = opening(dt);
  if (open < 1) {
    g.translate(cx, cy);
    g.globalAlpha = ease((dt - closedAt) / 0.23);
    const gap = blades(open);
    g.globalAlpha = 1;
    g.clip(gap);
    g.translate(-cx, -cy);
    if (blurred) g.drawImage(blurred, 0, 0, w, h);
    // A soft shadow falls just inside each edge, never across the room.
    g.translate(cx, cy);
    g.lineJoin = "round";
    g.strokeStyle = "#00000030";
    for (const width of [0.085, 0.052, 0.028, 0.013]) {
      g.lineWidth = R * width;
      g.stroke(gap);
    }
  } else if (blurred) g.drawImage(blurred, 0, 0, w, h);
  g.restore();

  if (dt < 5.05) return;
  const age = dt - 5.05;
  lights.forEach(([x, y], i) => {
    const t = age - (reduced() ? 0 : i * 0.56);
    const strength = ease(t / 0.46) * (0.54 - 0.22 * ease((t - 0.5) / 0.6));
    light("gray", x, y, R * 0.31, strength * 0.46);
    light("gray", x, y, R * 0.16, strength);
  });
}
