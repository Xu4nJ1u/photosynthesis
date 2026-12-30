// The camera pose is shared with the prologue. Only the eight shutter edges move.
function roomPicture() {
  const { x, y, s } = pad.roomPose;
  if (roomLayer) g.drawImage(roomLayer, x, y, 1440 * s, 900 * s);
}
const sunrise = 5.05,
  fadeStart = 0.85,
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

/*BLADES*/ function reveal(dt) {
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
    roomPicture();
    // A soft shadow falls just inside each edge, never across the room.
    g.translate(cx, cy);
    g.lineJoin = "round";
    g.strokeStyle = "#00000030";
    for (const width of [0.085, 0.052, 0.028, 0.013]) {
      g.lineWidth = R * width;
      g.stroke(gap);
    }
  } else roomPicture();
  g.restore();

  if (dt >= sunrise) sunOnGlass(pad.roomPose, dt - sunrise);
}
