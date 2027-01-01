import * as T from "three";

// The room batches static parts. Only the rotor and signal lenses need separate draws.
export function annex({ s, box, rod, cable, rock, bush, vine, light, block }) {
  const black = 0x101f23,
    dark = 0x1c3235,
    steel = 0x395455,
    edge = 0x72847a;
  const bone = 0xc2b999,
    rust = 0xa9542d,
    brass = 0xd39546,
    leather = 0x75422c;
  const amber = 0xffbd64,
    mint = 0xacffda,
    both = [-1, 1];
  const { sin, cos, PI } = Math;
  let seed = 605;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const lamp = (x, y, z, w, h, d, c) => box(x, y, z, w, h, d, c, null, true);
  const column = (x, z, lo, hi, r, c, tip = r) =>
    rod([x, lo, z], [x, hi, z], r, c, 8, tip);
  const panels = [0x475959, 0x354c4e, 0x415657, 0x485956];

  // Condensation and flaking paint share one transparent draw, including the roof panes.
  const atlas = document.createElement("canvas");
  atlas.width = 1024;
  atlas.height = 512;
  const ctx = atlas.getContext("2d");
  const mist = ctx.createLinearGradient(0, 0, 0, 512);
  mist.addColorStop(0, "#d1ffea48");
  mist.addColorStop(0.42, "#74aca10a");
  mist.addColorStop(0.75, "#31676111");
  mist.addColorStop(1, "#72a09165");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1550; i++) {
    ctx.fillStyle = i % 4 ? "#ddfffa33" : "#052f3330";
    ctx.fillRect(
      4 + rand() * 500,
      rand() * 512,
      1 + rand() * 2,
      1 + rand() ** 12 * 72,
    );
  }
  ctx.fillStyle = "#e0fff617";
  for (const x of [142, 172, 321]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 14, 0);
    ctx.lineTo(x - 120, 440);
    ctx.fill();
  }
  ["NURSERY", "DYNAMO", "RESERVE", "SERVICE"].forEach((title, i) => {
    const y = 128 * i;
    ctx.fillStyle = i === 0 ? "#c3d8b8c9" : "#e9be84bf";
    ctx.font = "bold 108px Arial";
    ctx.fillText("0" + (i + 1), 534, y + 102);
    ctx.fillRect(678, y + 24, 6, 80);
    ctx.font = "bold 46px monospace";
    ctx.fillText(title, 712, y + 59);
    for (let k = 0; k < 33; k++)
      ctx.fillRect(714 + k * 7, y + 79, 1 + rand() * 5, 22);
    ctx.clearRect(520, y + 62, 154, 4);
    for (let k = 0; k < 1600; k++)
      ctx.clearRect(
        524 + rand() * 486,
        y + rand() * 124,
        rand() * 5,
        rand() * 5,
      );
  });
  const positions = [],
    uv = [];
  // Local right and up span the entire quad. Tile -1 is wet glass.
  function decal([x, y, z], [ux, uy, uz], [vx, vy, vz], tile = -1) {
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      const a = u - 0.5,
        b = v - 0.5;
      positions.push(
        x + a * ux + b * vx,
        y + a * uy + b * vy,
        z + a * uz + b * vz,
      );
      uv.push(
        (tile < 0 ? 0 : 0.5) + 0.01 + u * 0.48,
        tile < 0 ? 0.01 + v * 0.98 : 0.75 - tile * 0.25 + v * 0.25,
      );
    }
  }

  // The old tiles finish at 6.79. A recessed plate keeps the seams dark.
  box(0, -0.38, 15.55, 17.6, 0.3, 15.9, dark);
  for (let j = 0; j < 10; j++) {
    const z = 7.61 + j * 1.62;
    for (let i = -5; i <= 5; i++) {
      box(
        i * 1.56,
        -0.13,
        z,
        1.535,
        0.26,
        1.595,
        pick([0x617167, 0x596963, 0x59645e, 0x697367]),
      );
    }
    for (const f of both) {
      const x = f * 6.95;
      box(x, 0.003, z, 0.42, 0.014, 1.59, black);
      for (let k = 0; k < 9; k++)
        box(x, 0.012, z - 0.71 + k * 0.177, 0.39, 0.018, 0.068, steel);
      box(x - 0.25 * f, 0.005, z, 0.044, 0.013, 1.56, brass);
    }
  }
  // Painted guide bends around the generator apron. Broken ticks catch the light.
  function stripe(x, z, X, Z) {
    const dx = X - x,
      dz = Z - z,
      len = Math.hypot(dx, dz),
      angle = [0, Math.atan2(dx, dz), 0];
    box((x + X) / 2, 0.006, (z + Z) / 2, 0.104, 0.014, len, brass, angle);
    for (let i = 0.22; i < len - 0.12; i += 0.45) {
      const u = i / len;
      box(
        x + u * dx + (0.145 * dz) / len,
        0.007,
        z + u * dz - (0.145 * dx) / len,
        0.045,
        0.015,
        0.22,
        edge,
        angle,
      );
    }
  }
  stripe(-1.38, 7, -1.38, 14.9);
  stripe(-1.38, 14.9, -4.5, 18.02);
  stripe(-4.5, 18.02, -4.5, 22.6);
  for (const z of [18.8, 20.5, 22.2]) {
    for (const f of both)
      box(-4.5 + f * 0.27, 0.018, z, 0.51, 0.012, 0.1, brass, [0, 0.54 * f, 0]);
  }

  // Pressure hull, ceiling trusses and longitudinal service pipes.
  box(0, 8.65, 15.39, 17.8, 0.3, 15.78, dark);
  for (const f of both) {
    box(8.88 * f, 4.25, 14.525, 0.46, 8.5, 17.35, dark);
    for (let j = 0; j < 10; j++) {
      const z = 6.71 + j * 1.72;
      box(f * 8.62, 4.25, z, 0.1, 8.48, 1.69, pick(panels));
      box(f * 8.55, 1.1, z, 0.08, 2.14, 1.64, steel);
      box(f * 8.5, 2.14, z, 0.08, 0.085, 1.64, j % 4 ? edge : rust);
      if (j % 2) continue;
      box(f * 8.43, 4.2, z, 0.31, 8.4, 0.28, dark);
      box(f * 8.26, 4.2, z, 0.085, 8.4, 0.14, edge);
      box(f * 7.64, 7.22, z, 2.12, 0.27, 0.24, steel, [0, 0, -f * 0.72]);
      for (const y of [0.38, 2.12, 6.48])
        box(f * 8.34, y, z, 0.44, 0.21, 0.42, steel);
    }
    for (const [x, y, r, c] of [
      [7.58, 6.54, 0.17, steel],
      [7.94, 6.16, 0.115, rust],
      [6.97, 7.04, 0.09, edge],
    ]) {
      rod([x * f, y, 5.82], [x * f, y, 23], r, c);
      for (let j = 0; j < 5; j++) {
        const z = 6.71 + j * 3.44;
        rod([x * f, y, z - 0.08], [x * f, y, z + 0.08], r + 0.035, black);
      }
    }
  }
  for (let j = 0; j < 10; j++) {
    const z = 6.71 + j * 1.72;
    box(0, 8.04, z, 17.3, 0.64, 0.23, steel);
    box(0, 7.7, z, 17.3, 0.095, 0.43, dark);
    if (j % 2 === 0) {
      for (const f of both) box(f * 4.5, 7.61, z, 1.15, 0.14, 0.48, steel);
    }
  }
  for (const z of [8.43, 15.31, 20.47]) {
    for (const f of both) column(f * 1.46, z, 6.99, 7.72, 0.029, black);
    box(0, 6.92, z, 3.68, 0.2, 0.47, black);
    for (const f of both)
      lamp(0.82 * f, 6.8, z, 1.54, 0.056, 0.21, z > 19 ? 0xffde9a : 0x9dc7bc);
  }
  for (let i = 0; i < 4; i++) {
    const z = 8.36 + i * 0.09;
    cable(
      [
        [-7.9, 6.3, z],
        [-5.2, 5.58 + i * 0.21, z - 0.45],
        [-2.5, 6.04 + i * 0.16, z - 0.24],
        [0.4, 7.7, z],
      ],
      0.024 + i * 0.007,
      i === 1 ? rust : black,
    );
  }

  // Inner wall face at z=23. The opening is exactly [-6.3,-2.7] by [0,4.9].
  box(-7.475, 4.25, 23.22, 2.35, 8.5, 0.44, steel);
  box(-4.5, 6.7, 23.22, 3.6, 3.6, 0.44, steel);
  box(2.975, 4.25, 23.22, 11.35, 8.5, 0.44, steel);
  for (const x of [-7.95, -1.28, 5.72, 8.08]) {
    box(x, 4.25, 22.9, 0.31, 8.5, 0.22, dark);
    box(x, 4.25, 22.77, 0.12, 8.5, 0.07, edge);
    for (const y of [0.5, 5.75, 7.62]) box(x, y, 22.76, 0.48, 0.25, 0.18, rust);
  }
  for (let i = 0; i < 10; i++)
    box(-7.65 + i * 1.7, 7.05, 22.96, 1.64, 2.52, 0.12, pick(panels));
  for (const y of [6.12, 6.48, 6.76]) {
    rod(
      [-8.6, y, 22.62],
      [8.6, y, 22.62],
      y === 6.12 ? 0.17 : 0.094,
      y === 6.48 ? rust : dark,
    );
    for (const x of [-7.95, -1.28, 5.72, 8.08])
      box(x, y, 22.64, 0.18, 0.42, 0.45, steel);
  }
  for (let j = 0; j < 7; j++)
    vine(6.25 + rand() * 1.72, 6.28, 22.48, 1.2 + rand() * 3.95, 0.165);
  cable(
    [
      [8, 7.65, 22.5],
      [6.35, 5.05, 22.35],
      [5.35, 5.45, 22.47],
      [4.48, 6.72, 22.59],
    ],
    0.048,
    black,
  );
  light(-0.35, 5.88, 20.45, 0xffd398, 17, 9);

  // Swivel repair chair, looking down -Z. The worn seat surface is at y=1.15.
  block(0, 7.04, 1.78, 1.56);
  column(0, 7, 0.01, 0.12, 0.7, dark, 0.63);
  column(0, 7, 0.12, 0.26, 0.54, steel, 0.31);
  column(0, 7, 0.24, 0.84, 0.18, edge);
  for (const y of [0.29, 0.39, 0.49, 0.59, 0.69])
    column(0, 7, y, y + 0.066, 0.23, black);
  for (let i = 0; i < 8; i++)
    column(
      0.59 * cos((i * PI) / 4),
      7 + 0.59 * sin((i * PI) / 4),
      0.108,
      0.148,
      0.036,
      brass,
    );
  box(0, 0.87, 7, 1.35, 0.19, 1.28, dark);
  box(0, 0.984, 7, 1.39, 0.068, 1.3, rust);
  for (let j = 0; j < 5; j++)
    box(0, 1.073, 6.52 + 0.24 * j, 1.32, 0.154, 0.231, leather);
  box(0, 1.76, 7.63, 1.35, 1.38, 0.21, steel);
  for (let j = 0; j < 5; j++)
    box(0, 1.32 + j * 0.244, 7.478, 1.16, 0.232, 0.145, leather);
  box(0, 1.82, 7.75, 1.05, 0.67, 0.06, dark);
  decal([0, 1.9, 7.784], [0.94, 0, 0], [0, 0.245, 0], 3);
  for (let i = 0; i < 7; i++)
    box(-0.36 + 0.12 * i, 1.604, 7.79, 0.064, 0.12, 0.034, black);
  for (const f of both) {
    rod([0.64 * f, 0.92, 7.39], [0.64 * f, 2.39, 7.69], 0.062, edge);
    rod([0.64 * f, 1.18, 7.47], [0.8 * f, 1.18, 7.47], 0.145, rust);
    rod([0.8 * f, 1.18, 7.47], [0.84 * f, 1.18, 7.47], 0.082, black);
    box(0.72 * f, 1.26, 6.68, 0.094, 0.66, 0.13, steel);
    box(0.72 * f, 1.54, 6.97, 0.22, 0.1, 1.05, edge);
    box(0.72 * f, 1.62, 6.97, 0.21, 0.09, 0.97, leather);
    box(0.57 * f, 1.73, 7.75, 0.075, 1.22, 0.084, bone);
  }
  cable(
    [
      [0.57, 1.79, 7.78],
      [0.62, 0.68, 7.82],
      [0.39, 0.38, 7.56],
      [0.1, 0.39, 7],
    ],
    0.032,
    black,
  );
  rod([-0.38, 0.8, 6.75], [-0.81, 0.63, 6.52], 0.028, edge);
  rod([-0.81, 0.63, 6.52], [-0.89, 0.61, 6.39], 0.059, rust);

  // A freestanding propagation house, with an open bay and a service aisle behind it.
  const gx = 4.45,
    gz = 12.5;
  block(gx, gz, 3.12, 5.96);
  box(gx, 0.53, gz, 2.98, 1.06, 5.86, dark);
  box(gx, 0.92, gz, 3.11, 0.18, 5.96, edge);
  box(gx, 1.07, gz, 2.87, 0.09, 5.7, 0x403b2a);
  for (const f of both) {
    const x = gx + f * 1.49;
    for (const y of [0.18, 1.12, 3.98]) box(x, y, gz, 0.12, 0.13, 5.94, steel);
    for (let j = 0; j < 4; j++) {
      const z = 10.28 + j * 1.48;
      box(x, 0.53, z, 0.055, 0.54, 1.39, j === 1 ? rust : steel);
      box(x + f * 0.031, 0.57, z, 0.038, 0.063, 0.52, black);
      if (f < 0 && j === 1) continue;
      decal([x, 2.55, z], [0, 0, 1.46], [0, 2.84, 0]);
    }
    for (const z of [9.54, 15.46])
      decal([gx + f * 0.75, 2.55, z], [1.49, 0, 0], [0, 2.84, 0]);
    // Faceted barrel roof, with a narrow vent along the ridge.
    for (let j = 0; j <= 4; j++) {
      const z = 9.54 + j * 1.48;
      box(x, 2.55, z, 0.09, 2.96, 0.09, edge);
      box(x, 3.91, z, 0.17, 0.29, 0.16, steel);
      rod([x, 3.98, z], [gx + f * 0.94, 4.92, z], 0.052, edge);
      rod([gx + f * 0.94, 4.92, z], [gx, 5.25, z], 0.052, steel);
      if (j === 4) break;
      decal(
        [gx + f * 1.215, 4.45, z + 0.74],
        [0, 0, 1.48],
        [-f * 0.55, 0.94, 0],
      );
      decal(
        [gx + f * 0.47, 5.085, z + 0.74],
        [0, 0, 1.48],
        [-f * 0.94, 0.33, 0],
      );
    }
    box(gx + f * 0.94, 4.91, gz, 0.095, 0.095, 5.98, dark);
    box(gx + f * 0.94, 4.82, gz, 0.148, 0.13, 5.67, steel);
    lamp(gx + f * 0.94, 4.734, gz, 0.085, 0.046, 5.54, mint);
  }
  box(gx, 5.25, gz, 0.22, 0.16, 6, dark);
  for (const z of [9.54, 15.46]) {
    box(gx, 2.55, z, 0.065, 2.86, 0.091, steel);
    box(gx, 4.04, z, 3.12, 0.18, 0.16, dark);
    box(gx, 4.28, z, 1.87, 0.52, 0.12, steel);
    decal(
      [gx, 4.28, z + (z < gz ? -0.064 : 0.064)],
      [z < gz ? -1.72 : 1.72, 0, 0],
      [0, 0.44, 0],
      0,
    );
    box(gx, 0.53, z, 2.86, 0.51, 0.088, steel);
    for (let j = -4; j <= 4; j++)
      box(gx + j * 0.24, 0.55, z, 0.11, 0.31, 0.105, dark);
  }
  // Crooked trunks, canopy, amber fruit and a second layer of seedlings below.
  const forest = [0x366235, 0x58813a, 0x8da43d, 0x527e47];
  for (let i = 0; i < 3; i++) {
    const z = 10.67 + i * 1.77,
      x = gx + 0.22 * cos(i * 4);
    const fork = [x - 0.24, 2.17, z + 0.24];
    rod([x, 1.08, z], fork, 0.115, 0x63533a, 8, 0.08);
    for (let j = 0; j < 5; j++) {
      const X = x + cos(j * 2.4) * 0.74,
        Y = 2.62 + j * 0.28 + rand() * 0.22,
        Z = z + sin(j * 2.4) * 0.74;
      rod(fork, [X, Y, Z], 0.056, 0x645738, 6, 0.019);
      bush(X, Y, Z, 0.51 + rand() * 0.32, forest, 10);
      if (j % 2 === 0) {
        column(X, Z, Y - 0.21, Y, 0.012, dark);
        rock(X, Y - 0.28, Z, 0.115, 0.152, 0.115, brass);
      }
    }
  }
  for (let i = 0; i < 26; i++)
    bush(
      3.44 + rand() * 2,
      1.08,
      9.94 + rand() * 5.1,
      0.42 + rand() * 0.53,
      forest,
      8,
    );
  for (let j = 0; j < 10; j++)
    vine(2.96, 4.01, 9.59 + rand() * 5.82, 0.5 + rand() * 1.88, 0.14);
  for (const z of [10.1, 13.88, 15.18]) {
    bush(2.89, 0.045, z, 0.73);
    vine(3.04, 1.12, z, 0.97, 0.13);
  }
  light(3.62, 3.58, 11.74, 0xaaffda, 12, 7.6);

  // Generator on low isolation mounts. The grille and hub stay on the chassis.
  const mx = -3.86;
  block(mx, 11.87, 2.8, 4.72);
  box(mx, 0.19, 11.87, 2.73, 0.38, 4.68, dark);
  for (const f of both) {
    box(mx + 1.23 * f, 0.39, 11.87, 0.18, 0.17, 4.57, rust);
    for (const z of [10.55, 12.84, 13.61])
      box(mx + 0.87 * f, 0.74, z, 0.34, 0.77, 0.34, steel);
  }
  const drum = (z, end, r, c) => rod([mx, 1.62, z], [mx, 1.62, end], r, c);
  drum(9.94, 13.92, 1.11, steel);
  drum(10.78, 12.72, 1.14, leather);
  for (let j = 0; j < 11; j++)
    drum(10.89 + j * 0.16, 10.965 + j * 0.16, 1.19, j % 3 ? rust : brass);
  for (const z of [9.91, 10.64, 12.68, 13.81]) {
    drum(z, z + 0.16, 1.23, dark);
    drum(z - 0.033, z + 0.012, 1.24, edge);
  }
  drum(9.84, 9.92, 1.04, bone);
  drum(9.79, 9.86, 0.92, black);
  const rotor = new T.InstancedMesh(
    new T.BoxGeometry(0.66, 0.16, 0.064),
    new T.MeshStandardMaterial({ roughness: 0.82 }),
    12,
  );
  rotor.position.set(mx, 1.62, 9.73);
  rotor.receiveShadow = true;
  s.add(rotor);
  const transform = new T.Matrix4();
  for (let i = 0; i < rotor.count; i++) {
    const a = (i * PI) / 6;
    transform
      .makeRotationZ(a + 0.28)
      .setPosition(0.555 * cos(a), 0.555 * sin(a), 0);
    rotor.setMatrixAt(i, transform);
    // One replacement blade makes the spin readable even at low frame rates.
    rotor.setColorAt(i, new T.Color(i === 0 ? rust : steel));
    rod(
      [mx + cos(a), 1.62 + sin(a), 9.85],
      [mx + cos(a), 1.62 + sin(a), 9.78],
      0.039,
      dark,
      6,
    );
    if (i % 3 === 0)
      rod(
        [mx, 1.62, 9.66],
        [mx + 0.95 * cos(a), 1.62 + 0.95 * sin(a), 9.66],
        0.032,
        edge,
      );
  }
  drum(9.6, 9.8, 0.31, rust);
  drum(9.56, 9.61, 0.223, dark);
  // The hub lens shares the cable's signal material below.
  for (let j = 0; j < 4; j++) {
    const x = mx - 0.61 + j * 0.39;
    cable(
      [
        [x, 2.5, 10.39],
        [x, 2.96, 10.94],
        [x, 2.94 + j * 0.085, 12.04],
        [x, 2.49, 13.42],
      ],
      0.047,
      j === 1 ? rust : black,
    );
  }
  box(-2.74, 1.78, 12.86, 0.38, 1.27, 1.92, steel);
  box(-2.537, 1.78, 12.86, 0.044, 1.13, 1.79, dark);
  // Run the feed above head height from the back of the instrument box to
  // the +X jamb of 07. Short separate bends keep the batched tubes smooth.
  rod([-2.73, 2.16, 13.8], [-2.73, 2.16, 13.97], 0.155, brass);
  const rise = [-2.61, 4.56, 15.31],
    drop = [-2.12, 4.56, 20.47];
  for (const [x, y, z] of [rise, drop]) {
    column(x, z, y, 7.7, 0.024, steel);
    box(x, y, z, 0.26, 0.26, 0.14, dark);
    box(x, y + 0.13, z, 0.29, 0.05, 0.17, brass);
  }
  box(-2.15, 2.95, 22.56, 0.42, 0.45, 0.84, dark);
  box(-2.11, 2.95, 22.13, 0.24, 0.31, 0.042, brass);
  column(-2.11, 22.28, 3.15, 3.27, 0.137, steel);
  const lead = (...points) => cable(points, 0.087, black);
  const feed = [
    lead(
      [-2.73, 2.16, 13.93],
      [-2.73, 2.33, 14.13],
      [-2.7, 3.75, 14.2],
      [-2.65, 4.42, 14.74],
      rise,
    ),
    lead(rise, [-2.39, 4.05, 17.86], drop),
    lead(
      drop,
      [-2.1, 4.65, 21.52],
      [-2.11, 4.41, 22.11],
      [-2.11, 3.96, 22.28],
      [-2.11, 3.2, 22.28],
    ),
  ];
  const lengths = feed.map((curve) => curve.getLength());
  const total = lengths.reduce((a, b) => a + b);
  const rings = Math.ceil(total / 0.32);
  const lenses = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 12),
    new T.MeshBasicMaterial({ fog: false }),
    rings + 2,
  );
  const mount = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    front = new T.Vector3(0, 0, 1);
  function lens(i, center, axis, radius, width) {
    mount.position.copy(center);
    mount.quaternion.setFromUnitVectors(up, axis);
    mount.scale.set(radius, width, radius);
    mount.updateMatrix();
    lenses.setMatrixAt(i, mount.matrix);
  }
  lens(0, new T.Vector3(mx, 1.62, 9.555), front, 0.123, 0.03);
  // Sample by distance, not spline parameter, for a steady travelling signal.
  for (let i = 1; i <= rings; i++) {
    let d = ((i - 0.5) / rings) * total,
      k = 0;
    while (d > lengths[k]) d -= lengths[k++];
    const curve = feed[k],
      u = d / lengths[k];
    const center = curve.getPointAt(u),
      axis = curve.getTangentAt(u);
    lens(i, center, axis, 0.106, 0.075);
    const rim = (offset) =>
      center.clone().addScaledVector(axis, offset).toArray();
    for (const side of both)
      rod(rim(side * 0.037), rim(side * 0.062), 0.101, steel);
  }
  lens(rings + 1, new T.Vector3(-2.11, 2.95, 22.09), front, 0.104, 0.05);
  s.add(lenses);
  light(-3.21, 3.71, 9.57, 0xffaa56, 13, 7.4);
  column(mx, 9.57, 4.37, 8.5, 0.027, black);
  column(mx, 9.57, 4.08, 4.38, 0.44, steel, 0.14);
  column(mx, 9.57, 4.02, 4.09, 0.285, bone);
  lamp(mx, 3.98, 9.57, 0.31, 0.11, 0.31, amber);

  // Pressure bottles, sight glasses and hose returns to the generator.
  for (const z of [12.85, 15.19]) {
    const x = -7.53,
      color = z < 14 ? 0x888d78 : 0x476566;
    block(x, z, 2.2, 2.04);
    column(x, z, 0.01, 0.42, 0.97, dark);
    column(x, z, 0.4, 4.72, 0.896, color);
    column(x, z, 4.72, 5.14, 0.896, color, 0.48);
    column(x, z, 5.14, 5.32, 0.39, steel);
    for (const y of [0.48, 1.24, 3.98, 4.61])
      column(x, z, y, y + 0.116, 0.935, y > 4 ? rust : dark);
    column(x, z, 5.31, 6.54, 0.15, rust);
    box(-6.628, 2.63, z, 0.089, 2.5, 0.28, dark);
    lamp(-6.571, 2.63, z, 0.039, 2.27, 0.058, z < 14 ? amber : 0x6da999);
    for (let j = 0; j < 10; j++)
      box(
        -6.57,
        1.62 + j * 0.217,
        z + 0.082,
        0.057,
        0.024,
        j % 3 ? 0.059 : 0.111,
        bone,
      );
    decal([x, 3.21, z - 0.9], [-0.78, 0, 0], [0, 0.22, 0], 2);
    cable(
      [
        [x, 5.23, z],
        [x + 0.43, 5.6, z],
        [-6.62, 5.69, z],
        [-6.56, 7.73, z],
      ],
      0.069,
      black,
    );
    cable(
      [
        [-6.72, 0.68, z],
        [-6.24, 0.086, z - 0.23],
        [-5.87, 0.083, z - 1.26],
        [-5.22, 0.22, 12.95],
      ],
      0.063,
      black,
    );
  }

  // Spare cells and salvaged tools on one wall, seed trays opposite.
  function rack(f, z, plants) {
    const x = f * 7.78;
    block(x, z, 1.5, 3.72);
    for (const sx of both)
      for (const sz of both)
        box(x + 0.62 * sx, 1.93, z + 1.78 * sz, 0.095, 3.86, 0.1, steel);
    for (let i = 0; i < 4; i++) {
      const y = 0.26 + i * 1.14;
      box(x, y, z, 1.42, 0.105, 3.72, edge);
      box(
        x - f * 0.683,
        y - 0.067,
        z,
        0.065,
        0.11,
        3.71,
        i === 2 ? rust : dark,
      );
      if (plants && i > 0) {
        for (let k = 0; k < 5; k++) {
          const Z = z - 1.38 + k * 0.69;
          column(x, Z, y + 0.05, y + 0.37, 0.19, k % 2 ? rust : steel, 0.292);
          column(x, Z, y + 0.37, y + 0.42, 0.305, dark);
          bush(
            x,
            y + 0.41,
            Z,
            i === 3 ? 0.57 + rand() * 0.65 : 0.56,
            forest,
            8,
          );
        }
        lamp(x - 0.37, y - 0.14, z, 0.07, 0.055, 3.31, mint);
      } else if (i === 2) {
        for (let k = 0; k < 6; k++) {
          const Z = z - 1.45 + 0.58 * k;
          column(x, Z, y + 0.05, y + 0.73, 0.214, k % 2 ? steel : brass);
          column(x, Z, y + 0.72, y + 0.81, 0.166, black, 0.091);
          column(x, Z, y + 0.81, y + 0.9, 0.068, edge);
        }
      } else {
        for (let k = 0; k < 3; k++) {
          const Z = z - 1.12 + k * 1.12,
            h = 0.4 + rand() * 0.34;
          box(x, y + 0.06 + h / 2, Z, 1.09, h, 1.01, pick(panels));
          box(x, y + 0.06 + h, Z, 1.14, 0.078, 1.06, black);
          box(
            x - f * 0.55,
            y + 0.06 + h * 0.66,
            Z,
            0.082,
            0.09,
            0.41,
            k === 2 ? rust : edge,
          );
        }
      }
    }
  }
  rack(-1, 8.66, false);
  rack(1, 16.06, true);
  for (let i = 0; i < 51; i++) {
    const z = 8 + rand() * 8.65,
      x = rand() < 0.7 ? 2.68 + rand() * 3.86 : -6.11 + rand() * 1.17;
    const r = 0.02 + rand() * 0.082;
    rock(
      x,
      r * 0.23,
      z,
      r,
      r * 0.36,
      r * 0.83,
      pick([edge, steel, 0x717e41, 0x605542]),
    );
  }
  const map = new T.CanvasTexture(atlas);
  map.colorSpace = T.SRGBColorSpace;
  const surfaces = new T.BufferGeometry();
  surfaces.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  surfaces.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  material.forceSinglePass = true;
  s.add(new T.Mesh(surfaces, material));

  const standby = new T.Color(amber),
    live = new T.Color(mint),
    tint = new T.Color();
  let lastPower, lastHint, lastQuiet;
  function update(powerAge, deniedAge, quiet) {
    const on = powerAge >= 0;
    // Integrate a linear speed ramp analytically so frame drops don't change phase.
    const t = on && !quiet ? powerAge : 0;
    const ramp = Math.min(t, 1.5);
    rotor.rotation.z = 4.2 * ((ramp * ramp) / 3 + t - ramp);

    const power = Math.min(powerAge, 1.8);
    const hint = !on && deniedAge >= 0 && deniedAge < 3.6 ? deniedAge : -1;
    if (power === lastPower && hint === lastHint && quiet === lastQuiet) return;
    lastPower = power;
    lastHint = hint;
    lastQuiet = quiet;
    for (let i = 0; i < lenses.count; i++) {
      const u = i / (lenses.count - 1);
      const lit = T.MathUtils.smoothstep(
        power - (quiet ? 0 : 1.65 * u),
        0,
        0.15,
      );
      // A failed open sends one slower amber wave back to the instrument box.
      // Reduced motion keeps the same information without a travelling pulse.
      const age = hint - (quiet ? 0 : 2.7 * (1 - u));
      const surge =
        age < 0
          ? 0
          : 1 -
            T.MathUtils.smoothstep(age, quiet ? 2.7 : 0.12, quiet ? 3.6 : 0.9);
      const idle = i === 0 || i === rings + 1 ? 0.9 : 0.42;
      tint
        .copy(standby)
        .multiplyScalar(idle + 2.6 * surge)
        .lerp(live, lit);
      lenses.setColorAt(i, tint);
    }
    lenses.instanceColor.needsUpdate = true;
  }
  update(-1, -1, false);
  return update;
}
