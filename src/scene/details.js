import * as T from "three";
import { random } from "./texture.js";
export function details(s) {
  function tile(w, h) {
    let img = document.createElement("canvas");
    img.width = w;
    img.height = h;
    return img.getContext("2d");
  }
  function plane(ctx, x, y, z, w, h, rotation = 0, add = false) {
    const map = new T.CanvasTexture(ctx.canvas);
    map.colorSpace = T.SRGBColorSpace;
    let obj = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        blending: add ? T.AdditiveBlending : T.NormalBlending,
      }),
    );
    obj.position.set(x, y, z);
    obj.rotation.z = rotation;
    s.add(obj);
    return obj;
  }
  const q = tile(512, 384);
  q.fillStyle = "#061813";
  q.fillRect(0, 0, 512, 384);
  q.strokeStyle = "#3e9180";
  q.fillStyle = "#62e6b3";
  q.lineWidth = 2;
  for (let i = 0; i < 19; i++)
    q.fillRect(32, 78 + 14 * i, random() * 97 + 27, 4);
  for (let i = 0; i < 18; i++)
    q.fillRect(402, 130 + 10 * i, random() * 69 + 12, 3);
  q.font = "bold 15px monospace";
  q.fillText("OPTICAL / EV-9              SERVICE MODE", 32, 49);
  q.strokeRect(31, 62, 448, 292);
  for (let r of [15, 37, 76, 82, 100]) {
    q.beginPath();
    q.arc(268, 204, r, 0, 6.29);
    q.stroke();
  }
  for (let i = 0; i < 8; i++) {
    let a = (i * Math.PI) / 4;
    q.beginPath();
    q.moveTo(268 + 37 * Math.cos(a), 204 + 37 * Math.sin(a));
    q.lineTo(268 + 86 * Math.cos(a + 0.92), 204 + 86 * Math.sin(a + 0.92));
    q.stroke();
  }
  for (let i = 0; i < 384; i += 4) {
    q.fillStyle = "#0427256f";
    q.fillRect(0, i, 512, 2);
  }
  plane(q, -2.53, 2.08, 0.07, 0.873, 0.634);
  let b = tile(256, 128);
  b.font = "bold 74px Arial";
  b.fillStyle = "#e2dbb092";
  b.fillText("07", 6, 78);
  b.fillRect(112, 18, 8, 76);
  b.font = "bold 18px monospace";
  b.fillText("R   /  03", 132, 44);
  for (let i = 0; i < 24; i++)
    b.fillRect(130 + 4 * i, 56, random() * 3 + 1, 20);
  for (let i = 0; i < 6000; i++)
    b.clearRect(
      random() * 256,
      random() * 128,
      random() * 2 + 1,
      random() * 2 + 1,
    );
  plane(b, -3.87, 3.57, -1.923, 0.51, 0.272, 0.0);
  // Local halos at the actual centers of the internal amber lamps.
  const sprite = tile(128, 128);
  let g = sprite.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#ffda88");
  g.addColorStop(0.12, "#ff9a44b2");
  g.addColorStop(0.24, "#ff792254");
  g.addColorStop(0.54, "#ff691017");
  g.addColorStop(1, "#ef500400");
  sprite.fillStyle = g;
  sprite.fillRect(0, 0, 128, 128);
  for (const [x, y, z, k] of [
    [-3.52, 5.38, -1.91, 1.65],
    [-1.48, 4.15, -1.56, 1.22],
    [-1.04, 3.23, -1.46, 0.69],
    [-1.953, 1.988, 0.111, 0.38],
  ])
    plane(sprite, x, y, z, k, k, 0, true);
  // A feathered sheet of dusty light fanning out from gaps above the aperture.
  const shafts = tile(1024, 1024);
  for (let i = 0; i < 58; i++) {
    const x = 480 + (random() - 0.5) * 811,
      w = 4 + random() ** 3 * 142;
    let a = shafts.createLinearGradient(x - w, 0, x + w, 0);
    a.addColorStop(0, "#fffbcb00");
    a.addColorStop(0.5, `rgba(255,208,136,${random() * 0.047})`);
    a.addColorStop(1, "#fffbcb00");
    shafts.fillStyle = a;
    shafts.fillRect(x - w, 0, w * 2, 1024);
  }
  let alpha = shafts.createLinearGradient(0, 0, 0, 1024);
  alpha.addColorStop(0, "#0000");
  alpha.addColorStop(0.31, "#000c");
  alpha.addColorStop(0.6, "#0008");
  alpha.addColorStop(1, "#0000");
  shafts.globalCompositeOperation = "destination-in";
  shafts.fillStyle = alpha;
  shafts.fillRect(0, 0, 1024, 1024);
  const rays = plane(shafts, 0.62, 2.79, -0.49, 4.1, 8.25, -0.821, true);
  rays.rotation.order = "ZXY";
  rays.rotation.x = -0.44;
}
