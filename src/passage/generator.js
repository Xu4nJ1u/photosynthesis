import * as T from "three";
import { createDialFace } from "./dialFace.js";

// One instrument, shared by the housing in the room and the readable close-up.
// Each detent offsets one half-wave by a quarter period. All three must be in
// phase with the original CRT before the generator can hold the load.
export function generator({ s, cam, box }) {
  const face = createDialFace();
  const texture = new T.CanvasTexture(face.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  const panel = new T.Mesh(
    new T.PlaneGeometry(1.92, 1.28),
    new T.MeshBasicMaterial({ map: texture, fog: false }),
  );
  panel.position.set(-2.45, 1.84, 12.86);
  panel.rotation.y = Math.PI / 2;
  s.add(panel);
  box(-2.53, 1.84, 12.86, 0.146, 1.37, 2.01, 0x172728);
  for (const sign of [-1, 1]) {
    box(-2.48, 1.84 + sign * 0.665, 12.86, 0.09, 0.043, 2, 0x927856);
    box(-2.48, 1.84, 12.86 + sign * 0.991, 0.09, 1.34, 0.045, 0x927856);
  }
  const turns = [1, 3, 2],
    shown = turns.slice(),
    from = turns.slice(),
    last = [-1, -1, -1];
  let hover = -1,
    onAt = null,
    deniedAt = null,
    dirty = true,
    painted = -1,
    t = 0;
  const distance = () =>
    Math.hypot(cam.position.x + 2.45, cam.position.z - 12.86);
  function reachable() {
    // Both the fan end and the aisle side are usable; never operate through
    // the back wall of the generator or through the tanks behind it.
    const { x, z } = cam.position;
    if (x < -2.44 && z > 9.48) return false;
    if (cam.rotation.x > 0.32) return false;
    const dx = Math.max(-5.26, Math.min(-2.45, x)) - x;
    const dz = Math.max(9.54, Math.min(14.2, z)) - z;
    const len = Math.hypot(dx, dz);
    const yaw = cam.rotation.y;
    return len < 3.35 && -dx * Math.sin(yaw) - dz * Math.cos(yaw) > len * 0.36;
  }
  function rotate(i, dir = 1) {
    if (i < 0 || i > 2 || onAt !== null) return;
    from[i] = shown[i];
    turns[i] += dir;
    last[i] = t;
    dirty = true;
  }
  function update(time, inspecting, quiet) {
    t = time;
    let animating = false;
    for (let i = 0; i < 3; i++) {
      if (shown[i] === turns[i]) continue;
      const k = quiet ? 1 : T.MathUtils.smoothstep(t - last[i], 0, 0.185);
      shown[i] = k === 1 ? turns[i] : T.MathUtils.lerp(from[i], turns[i], k);
      dirty = true;
      animating ||= k < 1;
    }
    if (onAt === null && !animating && turns.every((v) => v % 4 === 0)) {
      onAt = t;
      dirty = true;
      hover = -1;
    }
    if (
      !dirty &&
      (quiet ||
        time - painted < (inspecting ? 1 / 24 : 1 / 10) ||
        (!inspecting && distance() > 7))
    )
      return;
    face.paint(shown, hover, onAt !== null, t, quiet);
    texture.needsUpdate = true;
    dirty = false;
    painted = time;
  }
  function layout(w, h) {
    const scale = Math.min(w / 1320, h / 912);
    return { x: w / 2 - 600 * scale, y: h / 2 - 400 * scale, scale };
  }
  function hit(x, y) {
    const frame = layout(innerWidth, innerHeight);
    const u = (x - frame.x) / frame.scale,
      v = (y - frame.y) / frame.scale;
    if (u < 0 || u > 1200 || v < 0 || v > 800) return -2;
    return [260, 600, 940].findIndex((cx) => Math.hypot(u - cx, v - 574) < 140);
  }
  function draw(g, w, h, age, quiet) {
    const { x, y, scale } = layout(w, h);
    const k = quiet ? 1 : T.MathUtils.smoothstep(age, 0, 0.22);
    g.save();
    g.globalAlpha = k;
    g.fillStyle = "#030c0fbc";
    g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2);
    g.scale(0.94 + 0.06 * k, 0.94 + 0.06 * k);
    g.translate(-w / 2, -h / 2);
    g.translate(x, y);
    g.scale(scale, scale);
    g.shadowColor = "#000c";
    g.shadowOffsetY = 13;
    g.shadowBlur = 38;
    g.fillStyle = "#111c1d";
    g.beginPath();
    g.roundRect(-12, -12, 1224, 828, 39);
    g.fill();
    g.shadowColor = "transparent";
    g.beginPath();
    g.roundRect(0, 0, 1200, 800, 26);
    g.clip();
    g.drawImage(face.canvas, 0, 0);
    g.restore();
  }
  update(0, false, true);
  return {
    rotate,
    reachable,
    update,
    draw,
    hit,
    distance,
    select(i) {
      if (i !== hover) {
        hover = i;
        dirty = true;
      }
    },
    deny() {
      if (onAt === null && (deniedAt === null || t - deniedAt > 0.8))
        deniedAt = t;
    },
    get powerAge() {
      return onAt === null ? -1 : t - onAt;
    },
    get deniedAge() {
      return deniedAt === null ? -1 : t - deniedAt;
    },
    get live() {
      return onAt !== null && t - onAt >= 1.8;
    },
    get solved() {
      return onAt !== null;
    },
    get settings() {
      return turns.map((n) => ((n % 4) + 4) % 4).join("");
    },
  };
}
