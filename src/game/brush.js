// Luminous input and in-world hints. Draw soft precomputed light volumes, not line segments.
function buildLights(g) {
  const stamps = {};
  for (const [name, color, falloff] of [
    ["mist", "45dcf2", [1, 0.69, 0.36, 0.13, 0.036, 0]],
    ["core", "d6fffe", [1, 0.94, 0.51, 0.12, 0.021, 0]],
    ["gold", "ffbf60", [1, 0.69, 0.28, 0.107, 0.03, 0]],
    ["gray", "ffffff", [1, 0.93, 0.66, 0.31, 0.075, 0]],
    ["hot", "fff5d2", [1, 0.95, 0.4, 0.145, 0.009, 0]],
  ]) {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 128;
    const b = sprite.getContext("2d"),
      fade = b.createRadialGradient(64, 64, 0, 64, 64, 64);
    falloff.forEach((power, i) =>
      fade.addColorStop(
        [0, 0.105, 0.235, 0.44, 0.69, 1][i],
        "#" +
          color +
          Math.round(power * 255)
            .toString(16)
            .padStart(2, "0"),
      ),
    );
    b.fillStyle = fade;
    b.fillRect(0, 0, 128, 128);
    stamps[name] = sprite;
  }
  return function light(key, x, y, r, alpha, aspect = 1) {
    if (alpha < 0.002 || r < 0.05) return;
    const old = g.globalAlpha;
    g.globalAlpha = old * Math.min(1, alpha);
    g.drawImage(stamps[key], x - r, y - r * aspect, r * 2, r * 2 * aspect);
    g.globalAlpha = old;
  };
}
const light = buildLights(g);
const pathDust = [];
let source = null;
function clearTrail() {
  pathDust.length = 0;
  source = null;
}
// Sample by distance so slow moves and sparse fast pointer events have similar density.
const trailLife = 0.25;
function emit(px, py, t) {
  if (reduced()) return;
  if (source) {
    const [x, y, last] = source;
    const dx = px - x,
      dy = py - y,
      distance = hypot(dx, dy);
    if (distance < 2.5) return;
    const count = Math.min(256, Math.ceil(distance / 3));
    const span = Math.min(0.05, Math.max(0, t - last));
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      pathDust.push([
        x + u * dx,
        y + u * dy,
        t - span * (1 - u),
        Math.random() * T,
      ]);
    }
    if (pathDust.length > 1600) pathDust.splice(0, pathDust.length - 1600);
  }
  source = [px, py, t];
}
function brush(t, cursor, drawing = id !== null, scale = R) {
  if (!cursor) return;
  const x = cursor[0] * scale,
    y = cursor[1] * scale;
  g.save();
  g.globalCompositeOperation = "lighter";
  if (!drawing) {
    if (reduced()) clearTrail();
    let expired = 0;
    for (const [px, py, born, angle] of pathDust) {
      const age = clamp((t - born) / trailLife);
      if (age >= 1) {
        expired++;
        continue;
      }
      // The pale core disperses into a soft haze as each sample ages.
      const fade = (1 - age) ** 1.45,
        spread = 1 + 5 * age;
      const tx = px + cos(angle) * spread,
        ty = py + sin(angle) * spread;
      light("mist", tx, ty, 17 + 6 * age, 0.056 * fade);
      light(
        "core",
        tx,
        ty,
        7 + 3 * age,
        0.078 * fade * (0.8 + 0.2 * cos(angle)),
      );
    }
    if (expired) pathDust.splice(0, expired);
    light("mist", x, y, 38, 0.12);
    light("mist", x, y, 21, 0.16);
    light("core", x, y, 13, 0.36);
  } else {
    light("mist", x, y, 48, 0.29);
    light("mist", x, y, 17, 0.65);
    light("core", x, y, 6.5, 1);
  }
  g.restore();
}
