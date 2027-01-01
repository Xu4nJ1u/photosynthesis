import * as T from "three";
// The two leaves retract behind the wall, not into the walking lane.
export function hatch({ s, box, rod, light }) {
  const x = -4.5,
    z = 22.98;
  const steel = 0x334747,
    ochre = 0xc78a45,
    dark = 0x142225;
  const lamps = new T.MeshBasicMaterial({ color: 0x241a14 });
  function strip(u, y, z, w, h, d) {
    const bar = new T.Mesh(new T.BoxGeometry(w, h, d), lamps);
    bar.position.set(u, y, z);
    s.add(bar);
  }
  for (const side of [-1, 1]) {
    const u = x + side * 2.04;
    box(u, 2.52, 22.74, 0.46, 5.04, 0.54, dark);
    box(u, 2.52, 22.42, 0.34, 5.04, 0.23, steel);
    box(u, 1.02, 22.26, 0.38, 2.04, 0.2, ochre);
    for (let j = 0; j < 6; j++)
      box(u, 0.24 + j * 0.29, 22.146, 0.4, 0.13, 0.024, dark, [
        0,
        0,
        -side * 0.35,
      ]);
    for (const y of [2.35, 3.58, 4.66]) {
      box(u, y, 22.27, 0.49, 0.21, 0.14, 0x768475);
      rod([u, y, 22.16], [u, y, 22.2], 0.07, dark, 6);
    }
    strip(u, 2.95, 22.28, 0.09, 0.79, 0.052);
    box(x + side * 1.66, 0.02, 22.5, 0.06, 0.025, 2, ochre);
  }
  box(x, 5.17, 22.59, 4.68, 0.56, 0.85, dark);
  box(x, 5.15, 22.14, 4.12, 0.38, 0.12, steel);
  strip(x, 4.98, 22.06, 2.73, 0.046, 0.04);
  box(x, 0.014, 22.78, 3.64, 0.035, 0.94, steel);
  for (let i = 0; i < 5; i++)
    box(x, 0.038, 22.38 + 0.18 * i, 3.6, 0.02, 0.042, dark);
  const sheet = document.createElement("canvas");
  sheet.width = 768;
  sheet.height = 1024;
  const q = sheet.getContext("2d");
  let seed = 531;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  q.fillStyle = "#354844";
  q.fillRect(0, 0, 768, 1024);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 4; j++) {
      const a = 24 + i * 384,
        b = 16 + j * 251;
      q.fillStyle = "#192a29";
      q.fillRect(a, b, 336, 237);
      q.fillStyle = "#667269";
      q.fillRect(a + 3, b + 5, 330, 231);
      q.fillStyle = j === 1 ? "#c0803c" : "#475a54";
      q.fillRect(a + 4, b + 6, 328, 226);
      for (const k of [12, 324])
        for (const l of [16, 222]) {
          q.beginPath();
          q.arc(a + k, b + l, 5, 0, 7);
          q.fillStyle = "#212827";
          q.fill();
        }
    }
  q.textAlign = "center";
  q.fillStyle = "#f2e3bd";
  q.font = "900 151px Arial";
  q.fillText("0", 280, 436);
  q.fillText("7", 486, 436);
  q.font = "bold 19px monospace";
  q.fillText("S U R F A C E", 125, 402);
  q.fillText("A I R L O C K", 643, 402);
  for (const u of [185, 583])
    for (let i = 0; i < 7; i++) {
      q.fillStyle = "#202c2e";
      q.fillRect(u - 105, 800 + i * 21, 210, 11);
      q.fillStyle = "#849182";
      q.fillRect(u - 105, 812 + i * 21, 210, 2);
    }
  for (let i = 0; i < 49000; i++) {
    q.fillStyle = i % 2 ? "#d9c6a11b" : "#13181738";
    q.fillRect(rand() * 768, rand() * 1024, rand() * 2, 1 + rand() ** 9 * 14);
  }
  for (let i = 0; i < 5000; i++) {
    const u = rand() * 768,
      y = rand() * 1024;
    if (u % 384 < 43 || u % 384 > 340 || y % 251 < 26 || y > 935) {
      q.fillStyle = i % 3 ? "#8437128f" : "#261b12aa";
      q.fillRect(u, y, rand() * 8, rand() * 21);
    }
  }
  const panels = [];
  const cube = new T.BoxGeometry();
  for (const side of [-1, 1]) {
    const group = new T.Group();
    s.add(group);
    panels.push([side, group]);
    function part(geom, col, a, b, c, w, h, d, glow = false) {
      const mat = glow
        ? new T.MeshBasicMaterial({ color: col })
        : new T.MeshStandardMaterial({
            color: col,
            roughness: 0.54,
            metalness: 0.35,
          });
      const m = new T.Mesh(geom, mat);
      m.scale.set(w, h, d);
      m.position.set(a, b, c);
      group.add(m);
      return m;
    }
    part(cube, dark, 0, 2.44, 0, 1.8, 4.93, 0.19);
    const map = new T.CanvasTexture(sheet);
    map.colorSpace = T.SRGBColorSpace;
    map.repeat.x = 0.5;
    map.offset.x = side > 0 ? 0 : 0.5;
    const m = new T.Mesh(
      new T.PlaneGeometry(1.8, 4.88),
      new T.MeshStandardMaterial({ map, roughness: 0.83 }),
    );
    m.rotation.y = Math.PI;
    m.position.set(0, 2.45, -0.1);
    group.add(m);
    const edge = -side * 0.81;
    part(cube, 0x1a2222, edge, 2.46, -0.14, 0.14, 4.92, 0.1);
    part(
      cube,
      0xfdd38b,
      -side * 0.893,
      2.46,
      -0.156,
      0.014,
      4.82,
      0.02,
      true,
    ).material = lamps;
    for (const y of [1.46, 2.34, 3.06])
      part(cube, 0xb19362, edge, y, -0.202, 0.23, 0.145, 0.06);
    const h = edge + side * 0.37;
    for (const y of [1.75, 2.46])
      part(cube, steel, h, y, -0.21, 0.145, 0.146, 0.24);
    part(
      new T.CylinderGeometry(0.052, 0.052, 0.79, 12),
      ochre,
      h,
      2.1,
      -0.34,
      1,
      1,
      1,
    );
    part(cube, 0x8bf4cb, h, 2.63, -0.158, 0.18, 0.052, 0.038, true).material =
      lamps;
  }
  const spill = new T.PointLight(0xffb766, 5, 9, 1.5);
  spill.position.set(x, 3.2, 21);
  s.add(spill);
  const darkLens = new T.Color(0x311f16),
    warning = new T.Color(0xff7228),
    ready = new T.Color(0x68ffcf);
  return (open, power, quiet) => {
    const age = power.deniedAge;
    const denied =
      age < 0 || power.solved
        ? 0
        : 1 - T.MathUtils.smoothstep(age, quiet ? 1 : 0.15, 1.35);
    const on = T.MathUtils.smoothstep(power.powerAge, 1.65, 1.8);
    lamps.color.copy(darkLens).lerp(warning, denied).lerp(ready, on);
    spill.color.setHex(0xffb766).lerp(ready, on * (1 - open));
    for (const [side, p] of panels)
      p.position.set(
        x + side * (0.9 + 1.94 * open),
        0,
        z + 0.22 * Math.min(1, open * 8),
      );
    spill.intensity = 1.8 + 3 * denied + 6 * on + 39 * open;
  };
}
