import * as T from "three";

function surface(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d");
}

// The drifting seed from the letter, in the same ink as the writing.
function seedMark(c) {
  c.save();
  c.translate(409, 87);
  c.rotate(0.64);
  c.lineCap = "round";
  c.strokeStyle = "#655632";
  c.lineWidth = 3;
  c.stroke(new Path2D("M0 0 Q-9 32 0 67"));
  c.lineWidth = 1.9;
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.24;
    const x = 50 * Math.sin(a),
      y = -44 * Math.cos(a) + 3 * Math.sin(i * 4);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(x * 0.52 - 3, y * 0.61 - 6, x, y);
    c.stroke();
  }
  c.fillStyle = "#885925";
  c.beginPath();
  c.ellipse(0, 67, 3.4, 10, -0.12, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.setLineDash([2, 7]);
  c.strokeStyle = "#915d27b0";
  c.lineWidth = 2;
  c.stroke(new Path2D("M360 146 Q342 167 312 161"));
  c.setLineDash([]);
}

function stationery(paragraphs) {
  const c = surface(768, 960);
  const paper = c.createLinearGradient(0, 0, 710, 960);
  paper.addColorStop(0, "#d4ae72");
  paper.addColorStop(0.29, "#f5dfa9");
  paper.addColorStop(0.8, "#ebcf97");
  paper.addColorStop(1, "#c69d65");
  c.fillStyle = paper;
  c.fillRect(0, 0, 768, 960);
  // Keep texture variation independent of the room's seeded scenery.
  let seed = 683;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = "#85461917";
  for (let i = 0; i < 12000; i++)
    c.fillRect(random() * 768, random() * 960, 1 + random() * 5, 1.5);
  const crease = c.createLinearGradient(0, 451, 1, 502);
  crease.addColorStop(0, "#8b572000");
  crease.addColorStop(0.5, "#8b572034");
  crease.addColorStop(0.55, "#fff8d974");
  crease.addColorStop(1, "#fff8d900");
  c.fillStyle = crease;
  c.fillRect(0, 0, 768, 960);
  // The lifted corner catches light even with the room's unlit paper material.
  const curl = c.createLinearGradient(672, 864, 768, 960);
  curl.addColorStop(0, "#80552300");
  curl.addColorStop(0.42, "#80552350");
  curl.addColorStop(0.77, "#fff3c6df");
  curl.addColorStop(1, "#f5d58d");
  c.fillStyle = curl;
  c.fillRect(576, 768, 192, 192);
  seedMark(c);

  c.font =
    '40px "HanziPen SC", "STKaiti", "KaiTi", "Kaiti SC", "DFKai-SB", serif';
  c.fillStyle = "#382f25";
  c.strokeStyle = "#382f25";
  c.lineWidth = 1;
  let y = 212;
  function rule() {
    c.save();
    c.fillStyle = "#79573142";
    c.fillRect(44, y + 10, 680, 1.6);
    c.restore();
  }
  for (const paragraph of paragraphs) {
    let x = 137;
    rule();
    for (const ch of paragraph) {
      const w = c.measureText(ch).width;
      // Let closing punctuation hang into the margin, not start a new line.
      if (x + w > 705 && !"。，、？！》」）".includes(ch)) {
        x = 57;
        y += 70;
        rule();
      }
      c.save();
      c.translate(x, y + 3 * random() - 1.5);
      c.rotate((random() - 0.5) * 0.055);
      c.strokeText(ch, 0, 0);
      c.fillText(ch, 0, 0);
      c.restore();
      x += w;
    }
    y += 105;
  }
  return c;
}

function tape() {
  const c = surface(320, 84);
  c.fillStyle = "#d6b474c9";
  c.beginPath();
  for (let i = 0; i <= 14; i++) c.lineTo(i % 2 ? 7 : 0, i * 6);
  for (let i = 14; i >= 0; i--) c.lineTo(i % 2 ? 314 : 320, i * 6);
  c.closePath();
  c.fill();
  c.clip();
  c.fillStyle = "#fff1bd66";
  c.fillRect(0, 0, 320, 3);
  for (let i = 0; i < 320; i += 7) c.fillRect(i, 0, 0.8, 84);
  c.fillStyle = "#83531960";
  c.fillRect(0, 81, 320, 3);
  return c;
}

export function wallNote(s, paragraphs) {
  const ink = new T.CanvasTexture(stationery(paragraphs).canvas);
  ink.colorSpace = T.SRGBColorSpace;
  ink.anisotropy = 4;
  const page = new T.PlaneGeometry(0.77, 0.96, 16, 20);
  const { position, uv } = page.attributes;
  // Curl the free lower corner away from the wall, including its hit surface.
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const lift = Math.max(0, 1 - (1 - u + v) * 3.5) ** 2;
    position.setXYZ(
      i,
      position.getX(i) - 0.038 * lift,
      position.getY(i) + 0.048 * lift,
      0.011 * (1 - v) ** 3 + 0.108 * lift,
    );
  }
  page.computeVertexNormals();
  const note = new T.Mesh(
    page,
    new T.MeshBasicMaterial({ map: ink, color: 0xdcd5c8 }),
  );
  note.position.set(-0.66, 3.18, 22.987);
  note.rotation.set(0, Math.PI, -0.037);
  s.add(note);

  function trim(c, width, height, y, z) {
    const map = new T.CanvasTexture(c.canvas);
    map.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    mesh.position.set(0, y, z);
    mesh.raycast = () => {};
    note.add(mesh);
    return mesh;
  }
  const shadow = surface(256, 304);
  shadow.shadowBlur = 9;
  shadow.shadowOffsetX = 3;
  shadow.shadowOffsetY = 7;
  shadow.shadowColor = "#100c09ce";
  shadow.fillStyle = "#100c09b0";
  shadow.fillRect(32, 32, 192, 240);
  trim(shadow, 1.024, 1.216, 0, -0.009);
  trim(tape(), 0.32, 0.084, 0.477, 0.004).rotation.z = 0.088;
  return note;
}
