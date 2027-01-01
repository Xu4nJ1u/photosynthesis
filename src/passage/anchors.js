import { hangingVine } from "./hangingVine.js";
import * as T from "three";
// Project clues from the seated eye onto their actual depth planes.
const pitch = 0.014,
  focal = 450 / Math.tan((51 * Math.PI) / 360);
const ray = (u, v) => {
  const b = (450 - v) / focal;
  return [
    (u - 720) / focal,
    Math.sin(pitch) + b * Math.cos(pitch),
    Math.cos(pitch) - b * Math.sin(pitch),
  ];
};
function world(u, v, z) {
  const [x, y, d] = ray(u, v);
  return [(x * (7 - z)) / d, 2.55 + (y * (7 - z)) / d, z];
}
function ground(u, v) {
  const [x, y, d] = ray(u, v);
  return [(-2.54 * x) / y, 0.01, 7 + (2.54 * d) / y];
}
export function anchors({ s, rod, far }, art) {
  const { shape, fractureLine } = art;
  // Only the walkable room replaces the original landscape with the wastes.
  far.removeFromParent();
  far.material.map.dispose();
  far.material.dispose();
  far.geometry.dispose();
  for (let j = 1; j < fractureLine.length; j++)
    rod(
      world(...fractureLine[j - 1], -3.97),
      world(...fractureLine[j], -3.97),
      0.006,
      0xd1c9b3,
      4,
    );
  const corners = [ground(562, 756), ground(710, 756)];
  const points = [corners[0], corners[1], world(636, 702, corners[0][2])];
  const glass = new T.BufferGeometry().setFromPoints(
    points.map((p) => new T.Vector3(...p)),
  );
  glass.computeVertexNormals();
  s.add(
    new T.Mesh(
      glass,
      new T.MeshStandardMaterial({
        color: 0x98cecb,
        roughness: 0.16,
        metalness: 0.6,
        opacity: 0.6,
        transparent: true,
        side: T.DoubleSide,
      }),
    ),
  );
  for (let j = 0; j < 3; j++)
    rod(points[j], points[(j + 1) % 3], 0.009, 0xc9dddf, 5);
  const updateVine = hangingVine(s, art, world, ground(...art.fallPoint));
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = 264;
  ctx.canvas.height = 200;
  const texture = new T.CanvasTexture(ctx.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const crt = new T.Mesh(
    new T.PlaneGeometry(0.878, 0.64),
    new T.MeshBasicMaterial({ map: texture }),
  );
  crt.position.set(-2.53, 2.08, 0.074);
  s.add(crt);
  let last = -1;
  return (time) => {
    updateVine(time);
    if (time - last < 0.09) return;
    last = time;
    ctx.fillStyle = "#132221";
    ctx.fillRect(0, 0, 264, 200);
    ctx.strokeStyle = "#b5e5cb";
    ctx.lineWidth = 2.7;
    ctx.shadowBlur = 9;
    ctx.shadowColor = "#9af5d1";
    ctx.beginPath();
    for (const [a, b] of shape(3)) ctx.lineTo(132 + 120 * a, 100 + 120 * b);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e4fff038";
    for (let i = 0; i < 2200; i++)
      ctx.fillRect(Math.random() * 264, Math.random() * 200, 1, 1);
    ctx.fillStyle = "#060e177f";
    for (let j = 0; j < 200; j += 5) ctx.fillRect(0, j, 264, 1);
    texture.needsUpdate = true;
  };
}
