import { details } from "./details.js";
import { landscape, foliage, finish, leafMaterial, random } from "./texture.js";
import { lens } from "./lens.js";
import * as T from "three";
const V = (...a) => new T.Vector3(...a),
  pi = Math.PI,
  tau = pi * 2,
  { sin, cos } = Math;
let seed = 781;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  r = (a, b) => a + rand() * (b - a),
  pick = (a) => a[Math.floor(rand() * a.length)];
const X = 2.2,
  Y = 3.98,
  Z = -4,
  R = 3.03;
export function room(canvas, extend = null) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const s = new T.Scene(),
    cam = new T.PerspectiveCamera(51, 1, 0.06, 90);
  cam.position.set(0, 2.55, 7);
  cam.rotation.order = "YXZ";
  s.background = new T.Color(0x475653);
  s.fog = new T.FogExp2(0x496561, 0.014);
  const sun = new T.DirectionalLight(0xffdfad, 5.1);
  sun.position.set(6.6, 9, -8.5);
  sun.target.position.set(-1, 0, 2);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -9,
    right: 9,
    top: 8,
    bottom: -7,
    near: 0.1,
    far: 31,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00015;
  s.add(sun, sun.target, new T.HemisphereLight(0xb5d4ef, 0x698681, 0.87));
  function light(x, y, z, c, p, d) {
    let l = new T.PointLight(c, p, d, 1.65);
    l.position.set(x, y, z);
    s.add(l);
  }
  light(2, 4.3, -2.9, 0xffdda7, 25, 10);
  light(-4, 2.4, -0.8, 0xffb150, 4, 3);
  light(6, 2, 0, 0x99ddd1, 4, 4);
  light(-2.5, 2.07, 0.27, 0x62ebc7, 0.58, 2);
  light(-3.1, 4, -0.3, 0x9ac6ea, 3, 6);
  const solids = [],
    unlit = [];
  const cube = new T.BoxGeometry(),
    stone = new T.DodecahedronGeometry(1),
    cylinders = {};
  function add(
    g,
    c,
    x = 0,
    y = 0,
    z = 0,
    w = 1,
    h = 1,
    d = 1,
    rot,
    glow = false,
  ) {
    let q = rot?.isQuaternion
      ? rot
      : new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0])));
    let m = new T.Matrix4().compose(V(x, y, z), q, V(w, h, d));
    (glow ? unlit : solids).push({ g, m, c: new T.Color(c) });
  }
  function batch(list, flat, plants = false) {
    let size = list.reduce(
        (n, { g }) => n + (g.index || g.attributes.position).count,
        0,
      ),
      pos = new Float32Array(size * 3),
      colors = pos.slice(),
      norm = pos.slice(),
      uv = new Float32Array(size * 2),
      i = 0,
      v = V();
    for (let { g, m, c } of list) {
      let a = g.attributes,
        N = new T.Matrix3().getNormalMatrix(m);
      for (let j = 0; j < (g.index || a.position).count; j++) {
        const k = g.index ? g.index.getX(j) : j;
        v.fromBufferAttribute(a.position, k).applyMatrix4(m).toArray(pos, i);
        let shade = flat
          ? 1
          : Math.min(1, 0.36 + v.y * 0.52) *
            Math.min(1, 0.62 + Math.abs(v.z + 4) * 0.6);
        v.fromBufferAttribute(a.normal, k)
          .applyNormalMatrix(N)
          .toArray(norm, i);
        if (plants) {
          uv[(i / 3) * 2] = a.uv.getX(k);
          uv[(i / 3) * 2 + 1] = a.uv.getY(k);
        }
        colors[i] = c.r * shade;
        colors[i + 1] = c.g * shade;
        colors[i + 2] = c.b * shade;
        i += 3;
      }
    }
    let g = new T.BufferGeometry();
    for (let [k, b] of Object.entries({
      position: pos,
      color: colors,
      normal: norm,
    }))
      g.setAttribute(k, new T.BufferAttribute(b, 3));
    if (plants) g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    const mesh = new T.Mesh(
      g,
      plants
        ? leafMaterial()
        : flat
          ? new T.MeshBasicMaterial({
              vertexColors: true,
              side: T.DoubleSide,
              fog: false,
            })
          : new T.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.88,
              flatShading: true,
              side: T.DoubleSide,
            }),
    );
    if (!flat && !plants) finish(mesh.material);
    mesh.receiveShadow = mesh.castShadow = !flat;
    s.add(mesh);
    list.length = 0;
  }
  const box = (x, y, z, w, h, d, c, rot, l) =>
    add(cube, c, x, y, z, w, h, d, rot, l);
  const rock = (x, y, z, w, h, d, c) =>
    add(stone, c, x, y, z, w, h, d, [r(-0.2, 0.2), r(0, 4), r(-0.2, 0.2)]);
  const rod = (a, b, rad, c, n = 8, tip = rad, l = false) => {
    if (rad > 0.078) n = rad > 0.2 ? 36 : 16;
    let u = V(...a),
      v = V(...b),
      axis = v.clone().sub(u),
      mid = v.add(u).multiplyScalar(0.5),
      key = n + "_" + (tip / rad).toFixed(2);
    let g = (cylinders[key] ??= new T.CylinderGeometry(tip / rad, 1, 1, n));
    add(
      g,
      c,
      ...mid.toArray(),
      rad,
      axis.length(),
      rad,
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize()),
      l,
    );
  };
  function cable(points, w, c) {
    let curve = new T.CatmullRomCurve3(points.map((p) => V(...p)));
    add(new T.TubeGeometry(curve, 22, w, 5, false), c);
    return curve;
  }
  const steel = 0x344b4c,
    dark = 0x182b2d,
    edge = 0x64736a,
    ivory = 0xc4b99b,
    rust = 0xb46532,
    black = 0x101e20,
    amber = 0xffba57;
  const warm = [0x9c552c, 0xbb6c38, 0xd79043],
    panels = [0x465857, 0x3a5151, 0x52605b, 0x475e5a];
  const sx = 548,
    sy = 399,
    sky = landscape(sx, sy);
  const tex = new T.CanvasTexture(sky);
  tex.colorSpace = T.SRGBColorSpace;
  const far = new T.Mesh(
    new T.PlaneGeometry(12.6, 12.6),
    new T.MeshBasicMaterial({ map: tex, fog: false }),
  );
  far.position.set(X * 1.36, 2.55 + (Y - 2.55) * 1.36, -8);
  s.add(far);
  const sunPoint = V(
    far.position.x + ((sx - 512) * 12.6) / 1024,
    far.position.y + ((512 - sy) * 12.6) / 1024,
    -8,
  );
  // Radial metal bulkhead and interrupted concentric trim
  function ring(start, end, inside, out, z, d, c, n = 48) {
    let g = new T.RingGeometry(inside, out, n, 1, start, end - start);
    add(g, c, X, Y, z);
    if (d > 0)
      add(
        new T.CylinderGeometry(
          inside,
          inside,
          d,
          n,
          1,
          true,
          start + pi / 2,
          end - start,
        ),
        c,
        X,
        Y,
        z - d / 2,
        1,
        1,
        1,
        [pi / 2, 0, 0],
      );
  }
  ring(0, tau, R, 5.7, Z, 0.26, steel, 64);
  for (let i = 0; i < 32; i++) {
    let a = (i * tau) / 32;
    ring(
      a + 0.004,
      a + tau / 32 - 0.004,
      R + 0.16,
      5.6,
      Z + 0.018,
      0,
      pick(panels),
      4,
    );
  }
  for (let [rad, w, z, col] of [
    [3.78, 0.16, 0.1, dark],
    [3.66, 0.06, 0.18, edge],
    [3.51, 0.13, 0.19, black],
    [3.1, 0.09, 0.15, ivory],
    [3.01, 0.05, 0.07, rust],
    [2.97, 0.025, -0.03, ivory],
  ])
    ring(0, tau, rad, rad + w, Z + z, w, col, 64);
  const radial = (a, rad, w, h, d, z, c, l = false) =>
    box(X + cos(a) * rad, Y + sin(a) * rad, Z + z, w, h, d, c, [0, 0, a], l);
  for (let i = 0; i < 24; i++) {
    let a = (i * tau) / 24;
    ring(
      a + 0.012,
      a + tau / 24 - 0.012,
      3.2,
      3.5,
      Z + 0.21,
      0,
      i % 4 ? pick([0x9a9c84, 0xbdb495, 0xadb0a1]) : rust,
      5,
    );
    radial(a, 3.36, 0.5, 0.059, 0.22, 0.24, dark);
    radial(a + 0.045, 3.36, 0.08, 0.08, 0.09, 0.26, black);
    radial(a + 0.216, 3.36, 0.08, 0.08, 0.09, 0.26, black);
    if (i % 3 === 0) {
      radial(a, 3.68, 0.41, 0.24, 0.31, 0.27, steel);
      radial(a, 3.72, 0.17, 0.13, 0.06, 0.45, ivory);
    }
    for (let j = 0; j < 5; j++)
      radial(a + j * 0.052, 3.96, 0.18, 0.019, 0.04, 0.05, dark);
  }
  for (let i = -8; i <= 5; i++) {
    let x = i * 1.6;
    if (x < -2.2 || x > 6.3) {
      box(x, 4, -4.23, 1.59, 9, 0.45, pick(panels));
      for (let j = 0; j < 4; j++)
        box(x, j * 2 + 1, -3.97, 1.48, 1.91, 0.08, pick(panels));
    }
  }
  for (let x of [-8, -6.2, -2.1, 6.55, 8.3]) {
    box(x, 4, -3.7, 0.28, 8, 0.73, dark);
    box(x, 4, -3.28, 0.18, 8, 0.15, edge);
    for (let y of [1, 4, 7]) box(x, y, -3.2, 0.44, 0.25, 0.4, rust);
  }
  for (let i = -7; i < 8; i++)
    for (let j = 0; j < 7; j++) {
      let x = i * 1.56,
        z = j * 1.57 - 3.4;
      box(
        x,
        -0.13,
        z,
        1.534,
        0.26,
        1.54,
        pick([0x67746c, 0x536461, 0x555c50, 0x6c7568]),
      );
      if (i % 4 === 1) {
        box(x - 0.53, 0.004, z, 0.044, 0.012, 1.5, 0xc49449);
        for (let k = 0; k < 9; k++)
          box(x - 0.34, 0.009, z - 0.58 + k * 0.14, 0.14, 0.015, 0.055, black);
      }
    }
  // The old fixed view hid the backs of these slabs. From the sill even
  // a short overhang would cut a straight black edge across the sky.
  box(0, -0.37, extend ? 2 : 0, 25, 0.3, extend ? 12 : 16, dark);
  box(0, 8.6, extend ? 1.75 : 0, 26, 0.25, extend ? 11.5 : 15, dark);
  for (let i = 0; i < 6; i++) {
    let z = -3.7 + i * 1.74;
    box(0, 8, z, 22, 0.46, 0.32, steel);
    box(0, 7.7, z, 22, 0.12, 0.6, dark);
    for (let side of [-1, 1]) {
      let x = side * 9;
      box(x, 4, z, 0.64, 9, 1.79, steel);
      box(x * 0.96, 4, z, 0.7, 9, 0.19, dark);
    }
  }
  for (let y of [6.3, 6.65, 7.1]) {
    rod([-9, y, -3], [-2, y, -3], 0.14, edge);
    for (let x = -8; x < -1.9; x += 1.05)
      rod([x, y, -3], [x + 0.12, y, -3], 0.18, dark);
  }
  // Worn instruments and utility railing
  function cabinet(x, y, z, w, h) {
    box(x, y + h / 2, z, w, h, 1, steel);
    box(x, y + h / 2, z + 0.485, w * 0.9, h * 0.92, 0.1, black);
    for (let j = 0; j < 5; j++) {
      let a = y + (h * (j + 0.67)) / 5.4;
      box(x, a, z + 0.55, w * 0.85, h * 0.162, 0.11, pick(panels));
      box(x, a, z + 0.63, w * 0.41, 0.045, 0.08, dark);
      box(
        x - 0.33 * w,
        a,
        z + 0.615,
        0.089,
        0.035,
        0.05,
        j % 2 ? amber : ivory,
        null,
        true,
      );
    }
    box(x, y + h, z, w + 0.07, 0.105, 1.15, edge);
  }
  cabinet(-6.6, 0, -2.35, 2, 3.4);
  cabinet(-4.55, 0, -2.32, 1.9, 2.1);
  cabinet(7.25, 0, -2.3, 1.6, 3.7);
  cabinet(5.9, 0, -1.57, 1.25, 1.75);
  for (let y of [1.06, 1.44])
    rod([-0.95, y, -2.92], [5.47, y, -2.92], 0.042, y > 1.1 ? rust : dark);
  for (let x = -1; x < 5.5; x += 1.6) {
    box(x, 0.76, -2.92, 0.09, 1.61, 0.09, dark);
    box(x, 1.42, -2.92, 0.15, 0.19, 0.14, edge);
  }
  for (let x of [-4.5, -3.5, -2.9, 6.86, 7.35, 7.72]) {
    rod([x, 1.2, -3.36], [x, 7.7, -3.36], 0.12, rand() > 0.4 ? dark : rust);
    for (let y of [2, 5.7, 7])
      rod([x, y, -3.36], [x, y + 0.13, -3.36], 0.165, edge);
  }
  for (let i = 0; i < 6; i++) {
    let z = r(-3, -1);
    cable(
      [
        [-6.5, 8, z],
        [-5 + r(-0.6, 1), r(4, 6), z],
        [-2.8, r(4.6, 6.6), z],
        [-1.2 + r(-0.5, 1.6), 7.9, z],
      ],
      r(0.024, 0.063),
      black,
    );
  }
  // Articulated service crane, with a gripper
  function joint(p, rad) {
    let [x, y, z] = p;
    for (let k = 0; k < 12; k++) {
      const a = (k * tau) / 12,
        dx = x + rad * 0.737 * cos(a),
        dy = y + rad * 0.737 * sin(a);
      rod([dx, dy, z + 0.29], [dx, dy, z + 0.33], rad * 0.068, black, 8);
      rod([dx, dy, z + 0.325], [dx, dy, z + 0.345], rad * 0.047, edge, 6);
    }
    for (let k = 0; k < 24; k++) {
      const a = (k * tau) / 24;
      box(
        x + cos(a) * rad * 0.94,
        y + sin(a) * rad * 0.94,
        z + 0.19,
        0.094,
        0.027,
        0.048,
        steel,
        [0, 0, a],
      );
    }

    for (let [w, d, c] of [
      [1, 0.2, dark],
      [0.84, 0.31, ivory],
      [0.63, 0.34, steel],
      [0.45, 0.37, black],
      [0.27, 0.4, rust],
      [0.13, 0.415, amber],
    ])
      rod([x, y, z - 0.25], [x, y, z + d], rad * w, c, 12, rad * w, w === 0.13);
  }
  function arm(a, b, w) {
    let p = V(...a),
      v = V(...b).sub(p),
      pos = (t) => v.clone().multiplyScalar(t).add(p).toArray();
    rod(a, b, w * 0.77, dark);
    for (let band of [0.22, 0.27, 0.55, 0.58, 0.68, 0.71, 0.79]) {
      rod(pos(band), pos(band + 0.009), w * 1.04, black);
      rod(pos(band + 0.008), pos(band + 0.014), w * 1.045, edge);
    }
    for (let j = 0; j < 3; j++) {
      const at = (t) => {
        let q = pos(t);
        q[2] += w * 0.69;
        q[0] += w * (j - 1) * 0.18;
        return q;
      };
      let q = at(0.4);
      q[0] -= 0.12;
      q[1] -= 0.12;
      q[2] += 0.21;
      let q2 = at(0.72);
      q2[2] += 0.18;
      cable([at(0.1), q, q2, at(0.94)], 0.016, j ? black : rust);
    }
    for (let [lo, hi, col] of [
      [0.12, 0.26, rust],
      [0.26, 0.68, ivory],
      [0.69, 0.83, edge],
    ])
      rod(pos(lo), pos(hi), w, col, 6, w * 0.93);
    for (let off of [-1, 1]) {
      let perp = V(-v.y, v.x, 0)
        .normalize()
        .multiplyScalar(w * off);
      perp.z = 0.06;
      let at = (t) =>
        V(...pos(t))
          .add(perp)
          .toArray();
      rod(at(0.14), at(0.82), 0.052, black);
      rod(at(0.15), at(0.54), 0.085, edge);
    }
  }
  const A = [-4.3, 1.95, -2.38],
    B = [-3.52, 5.38, -2.36],
    C = [-1.48, 4.15, -2.02],
    D = [-1.04, 3.23, -1.93];
  arm(A, B, 0.44);
  arm(B, C, 0.32);
  arm(C, D, 0.218);
  joint(A, 0.6);
  joint(B, 0.58);
  joint(C, 0.43);
  joint(D, 0.26);
  cable([B, [-3.15, 4.36, -2.2], [-2, 3.9, -2.25], C], 0.063, black);
  for (let f of [-1, 1]) {
    let p = [-0.98 + 0.32 * f, 2.91, -1.93];
    rod(D, p, 0.09, edge, 6);
    rod(p, [-0.98 + 0.19 * f, 2.55, -1.93], 0.084, ivory, 6, 0.035);
  }
  // Grounding wires following the opening, loose tails and tendrils
  for (let i = 0; i < 8; i++) {
    let a = 3.75 + i * 0.043;
    let pts = [];
    for (let j = 0; j <= 22; j++) {
      let t = 3.19 - j * 0.147;
      pts.push([
        X + cos(t) * a,
        Y + sin(t) * a - 0.18 * sin(t * 3 + i * 0.2),
        -3.42 + i * 0.022,
      ]);
    }
    cable(pts, i === 4 ? 0.057 : 0.019, i === 4 ? rust : black);
  }
  for (let i = 0; i < 9; i++) {
    let x = -1.97 - random() * 0.46;
    let h = random() * 1.45;
    cable(
      [
        [x, 7.6, -2.5],
        [x - 0.58, 5.75, -1.61],
        [x + 0.11, 4.43 - h, -1.66],
        [x + 0.84, 4.32, -1.88],
      ],
      0.011 + random() * 0.019,
      i === 3 ? rust : black,
    );
  }
  // Heavy workbench and CRT
  for (let x of [-4.8, -1.58]) box(x, 0.69, -0.48, 0.18, 1.4, 1.1, dark);
  box(-3.2, 1.42, -0.43, 3.84, 0.17, 1.32, ivory);
  box(-3.2, 1.25, -0.45, 3.8, 0.2, 1.23, steel);
  box(-2.09, 1.28, 0.18, 0.82, 0.07, 0.04, rust);
  box(-2.45, 1.64, -0.4, 1, 0.32, 0.62, steel);
  box(-2.45, 2.08, -0.44, 1.26, 0.91, 0.77, ivory);
  box(-2.45, 2.08, -0.04, 1.17, 0.84, 0.1, dark);
  box(-2.53, 2.08, 0.025, 0.87, 0.64, 0.07, 0x081513, null, true);
  for (let i = 0; i < 6; i++)
    box(
      -2.85,
      2.31 - i * 0.068,
      0.065,
      0.1 + r(0, 0.25),
      0.016,
      0.01,
      0x041513,
      null,
      true,
    );
  for (let i = 0; i < 4; i++)
    box(
      -1.953,
      1.85 + i * 0.138,
      0.035,
      0.062,
      0.05,
      0.06,
      i === 1 ? amber : edge,
      null,
      i === 1,
    );
  for (let i = 0; i < 5; i++)
    cable(
      [
        [-3.4, 0.1, -0.1],
        [-2 + r(-1, 1), 0.08, 1],
        [r(-0.9, 1), 0.082, 1.52],
        [r(1, 4), 0.07, 4.4],
      ],
      r(0.025, 0.052),
      i === 2 ? rust : dark,
    );
  // Close foreground machine housings and console rails
  for (let f of [-1, 1]) {
    let x = 4.36 * f;
    cabinet(x, 0, 2.1, 2, 1.12);
    box(x, 1.05, 2.15, 2.32, 0.21, 1.44, dark);
    box(x, 1.1, 2.78, 2.15, 0.1, 0.22, rust);
    for (let j = 0; j < 7; j++)
      box(x + j * 0.12 - 0.6, 0.88, 2.66, 0.055, 0.19, 0.1, black);
  }

  // Folded, tapering leaf meshes
  function shape(points) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points.flat(2), 3));
    g.computeVertexNormals();
    return g;
  }
  const leafgeo = foliage();
  const greens = [
      0x87ae3b, 0x739533, 0x456e33, 0x3c6835, 0x96b845, 0x86a736, 0xb6be4d,
    ],
    woods = [0x184738, 0x356035, 0x537632, 0x739a38, 0x487033];
  function leaf(p, l, angle, c, w = 0.88, lean = 0.1, spin = 0) {
    add(
      leafgeo,
      c,
      ...p,
      l * w,
      l,
      l,
      new T.Quaternion().setFromEuler(new T.Euler(lean, spin, angle, "YZX")),
    );
  }
  function vine(x, y, z, h, w = 0.17) {
    let curve = cable(
      Array.from({ length: 7 }, (_, i) => [
        x + sin(x * 3 + i * 0.98) * h * 0.034,
        y - (i * h) / 6,
        z + cos(i + z) * 0.082,
      ]),
      w * 0.08,
      0x475830,
    );
    for (let i = 0; i < (h * 1.2) / w; i++) {
      let t = (i * w) / (1.2 * h),
        p = curve.getPoint(t).toArray(),
        a = (i % 2 ? -1 : 1) * r(1.65, 2.93);
      leaf(
        p,
        w * r(0.85, 1.75) * (1 - 0.62 * t),
        a,
        pick(rand() < 0.35 ? greens : woods),
        r(0.78, 1.32),
        r(-0.5, 0.5),
        r(-1, 1),
      );
    }
  }
  for (let i = 0; i < 53; i++) {
    let x = r(-6.4, 7.7);
    vine(
      x,
      7.96,
      r(-3.1, -2.45),
      r(1.1, Math.abs(x - 2.55) < 1.6 ? 1.8 : 5.8),
      r(0.085, 0.24),
    );
  }
  for (let [x, y, z, h] of [
    [-1.62, 4.42, -1.61, 1.33],
    [-2.7, 5.23, -1.72, 1.5],
    [4.84, 5.9, -3.32, 3.55],
    [5.36, 5.4, -3.08, 3.9],
    [0.11, 6.9, -3, 2.4],
    [-0.26, 6.4, -3, 3.36],
    [-2.98, 1.65, 0.32, 1.18],
    [5.44, 1.93, -0.92, 1.63],
  ])
    vine(x, y, z, h);
  for (let i = 0; i < 21; i++)
    vine(
      pick([-1, 1]) * r(1.4, 4),
      5.9,
      r(1.12, 2.62),
      r(0.4, 2.45),
      r(0.11, 0.24),
    );
  function bush(x, y, z, l, palette = greens, n = 14) {
    for (let i = 0; i < n; i++) {
      let a = r(0, tau);
      leaf(
        [x + r(-0.12, 0.12) * l, y, z],
        r(0.4, 1.38) * l,
        r(0.15, 1.45),
        pick(palette),
        r(0.3, 0.84),
        r(-0.22, 0.25),
        a,
      );
    }
  }
  function meadow(x, y, z, l) {
    rock(x, y, z, l, 0.29 * l, 0.8 * l, pick(woods));
    for (let i = 0; i < 9; i++)
      bush(
        x + r(-0.86, 0.86) * l,
        y + 0.18 * l,
        z + r(-0.5, 0.5) * l,
        r(0.23, 0.72) * l,
        rand() < 0.5 ? woods : greens,
        10,
      );
  }
  for (let i = 0; i < 56; i++) {
    let x = r(-6.4, 6.7),
      z = r(-2.6, 4.8);
    if (Math.abs(x + 0.3) < 1.43 && z > -0.7) continue;
    meadow(x, 0, z, r(0.29, 1.12));
  }
  for (let [x, y, z, l] of [
    [5.85, 1.8, -1.32, 0.67],
    [-3.62, 1.52, -0.32, 0.71],
    [-3.31, 5.64, -2.15, 0.54],
    [4.4, 1.13, 2.1, 1.27],
    [-4.13, 1.2, 2.33, 1.16],
    [3.12, 0.89, 2.4, 1.09],
    [-1.32, 2.22, 4.82, 0.41],
  ]) {
    if (z < 4) meadow(x, y, z, l);
  }
  for (let i = 0; i < 380; i++) {
    let x = r(-6, 6),
      z = r(-2.4, 4.1),
      l = r(0.015, 0.14);
    rock(
      x,
      l * 0.29,
      z,
      l,
      l * 0.4,
      l * 0.89,
      pick([0x88856e, 0x55564a, steel, 0x636c51, 0x869444]),
    );
  }
  function flower(x, y, z, h) {
    let p = [x + h * r(-0.24, 0.24), y + h, z];
    rod([x, y, z], p, 0.009, 0x657b2e, 4);
    let col = pick([0xffbb33, 0xff9324, 0xffe5a2, 0xffd459]);
    for (let j = 0; j < 5; j++)
      leaf(p, h * 0.105, (j * tau) / 5, col, 1.09, -0.3, 0);
    rock(...p, 0.021, 0.021, 0.021, rust);
  }
  for (let i = 0; i < 66; i++) {
    let x = r(0.55, 4.43),
      z = r(-1, 3.94);
    flower(x, 0, z, r(0.46, 1.19));
  }
  for (let f of [-1, 1]) {
    for (let i = 0; i < 14; i++)
      bush(f * r(1.05, 2.7), r(-0.02, 0.48), r(4, 5.92), r(0.52, 1.41), woods);
    for (let i = 0; i < 9; i++)
      flower(f * r(1, 2.5), 0.3, r(3.36, 5.3), r(0.63, 1.41));
  }
  // Maidenhair fronds and small weeds
  for (let j = 0; j < 65; j++) {
    let x = random() * 9 - 4.5,
      z = random() * 4.7 - 1.5;
    if (Math.abs(x) < 1.25) continue;
    let h = 0.45 + random() * 0.97;
    let a = random() * tau;
    const pt = (t) => [
      x + cos(a) * h * t,
      0.26 + h * t * (1.75 - t * 1.24),
      z + sin(a) * h * t,
    ];
    let lightGreen = 0x6a8f36;
    cable([pt(0), pt(0.35), pt(0.7), pt(1)], 0.008, lightGreen);
    for (let k = 1; k < 15; k++)
      for (let f of [-1, 1])
        leaf(
          pt(k / 15),
          h * (1 - k * 0.052) * 0.23,
          f * 1.12,
          lightGreen,
          0.42,
          0.18,
          a,
        );
  }
  // Moss along the sill, vent and seam details.
  for (let j = 0; j < 150; j++) {
    let a = 3.47 + random() * 1.21,
      rad = 3.25 + random() * 0.41;
    let x = X + cos(a) * rad,
      y = Y + sin(a) * rad;
    for (let k = 0; k < 5; k++)
      leaf(
        [x, y, -3.46],
        0.04 + random() * 0.24,
        random() * 3 - 1.5,
        random() < 0.6 ? 0x466224 : 0x768742,
        0.32 + 0.37 * random(),
        0.5,
        random() * 3,
      );
  }
  for (let j = 0; j < 16; j++)
    box(-2.961 + j * 0.057, 2.539, -0.43, 0.032, 0.01, 0.42, black);
  for (let x of [-3.029, -1.867])
    for (let y of [1.688, 2.476])
      rod([x, y, -0.04], [x, y, 0.028], 0.016, edge, 6);
  for (let k = 0; k < 22; k++) {
    let x = -4.88 + random() * 1.74,
      z = -0.89 + random() * 1.02;
    for (let j = 0; j < 9; j++)
      leaf(
        [x, 1.52, z],
        0.13 + random() * 0.36,
        random() * 3 - 1.5,
        0x697332,
        0.31,
        random() - 0.5,
        random() * 3,
      );
  }
  for (let k = 0; k < 23; k++) {
    let h = 0.46 + random() * 1.02,
      x = 2.72 + random() * 1.9;
    vine(x, 1.55, -2.92, h, 0.106);
  }
  // Optional walkable extension: share the same batches, materials and lights.
  const passage = extend?.({
    s,
    cam,
    renderer,
    far,
    sunPoint,
    box,
    rod,
    cable,
    rock,
    bush,
    vine,
    light,
  });
  batch(
    solids.filter((q) => q.g !== leafgeo),
    false,
  );
  batch(
    solids.filter((q) => q.g === leafgeo),
    false,
    true,
  );
  solids.length = 0;
  batch(unlit, true);
  // Soft-edged shafts of sunlight
  const beamtex = document.createElement("canvas");
  beamtex.width = 256;
  beamtex.height = 512;
  const bc = beamtex.getContext("2d"),
    buffer = bc.createImageData(256, 512);
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 256; x++) {
      let i = (y * 256 + x) * 4;
      buffer.data[i] = 255;
      buffer.data[i + 1] = 224;
      buffer.data[i + 2] = 143;
      buffer.data[i + 3] =
        255 *
        sin((pi * x) / 256) ** 0.61 *
        sin(pi * (0.1 + (0.9 * y) / 512)) ** 1.9 *
        Math.min(1, y / 78);
    }
  bc.putImageData(buffer, 0, 0);
  const rays = new T.CanvasTexture(beamtex);
  for (let i = 0; i < 15; i++) {
    const w = i === 0 ? 4.1 : r(0.055, 0.67),
      mat = new T.MeshBasicMaterial({
        map: rays,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: i === 0 ? 0.033 : r(0.002, 0.013),
      });
    let m = new T.Mesh(new T.PlaneGeometry(w, 9.2), mat);
    m.rotation.order = "ZXY";
    m.rotation.z = -0.64;
    m.rotation.x = -0.63;
    m.position.set(i ? r(-0.55, 2.92) : 1, 3, -0.22 + r(-0.42, 0.42));
    s.add(m);
  }
  const dust = new T.BufferGeometry().setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 650 }, () => [
        r(-6, 6),
        r(0.25, 7),
        r(-2, 5),
      ]).flat(),
      3,
    ),
  );
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 0.014,
      color: 0xffefb4,
      transparent: true,
      opacity: 0.65,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  s.add(motes);
  // Folded amber butterfly wings
  const butterfly = new T.Group();
  s.add(butterfly);
  butterfly.scale.setScalar(0.56);
  const wings = [];
  for (let f of [-1, 1]) {
    let g = new T.Group();
    g.scale.x = f;
    wings.push(g);
    butterfly.add(g);
    let a = [0, 0, 0],
      b = [0.24, 0.24, 0],
      c = [0.198, 0.038, 0],
      d = [0.156, -0.1, 0];
    for (let [points, color] of [
      [a.concat([0.024, 0.12, 0], b), 0xffd045],
      [a.concat(b, c), 0xff8b22],
      [a.concat(c, d), 0xffb835],
      [a.concat(d, [0.06, -0.126, 0]), 0xff6714],
      [b.concat(c, [0.262, 0.23, 0]), 0x391f1d],
    ])
      g.add(
        new T.Mesh(
          shape(points),
          new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
        ),
      );
  }
  details(s);
  const expose = lens(renderer, s, cam, sunPoint, passage?.vision);
  if (passage) butterfly.visible = false;
  function resize() {
    let w = innerWidth,
      h = innerHeight;
    cam.aspect = w / h;
    cam.fov = cam.aspect < 1 ? 63 : 51;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.75, 1810 / w, 1290 / h),
    );
    renderer.setSize(w, h, false);
  }
  if (passage) {
    return {
      ...passage,
      cam,
      renderer,
      render(t) {
        cam.updateMatrixWorld();
        motes.position.set(0.25 * sin(t * 0.15), sin(t * 0.25) * 0.19, 0);
        motes.rotation.y = 0.015 * t;
        passage.update(t);
        expose();
      },
    };
  }
  resize();
  function render(t, yaw, pitch) {
    cam.rotation.y = yaw;
    cam.rotation.x = pitch;
    cam.updateMatrixWorld();
    motes.position.set(0.25 * sin(t * 0.15), sin(t * 0.25) * 0.19, 0);
    motes.rotation.y = 0.015 * t;
    butterfly.position.set(
      1.8 + sin(t * 0.67) * 0.88,
      1.73 + sin(t * 1.34) * 0.28 + sin(t * 4) * 0.054,
      1 + cos(t * 0.67) * 0.69,
    );
    butterfly.rotation.z = cos(t * 1.34) * 0.43;
    wings.forEach(
      (g, i) => (g.rotation.y = (i ? 1 : -1) * (0.52 + 0.84 * sin(t * 15))),
    );
    expose();
    return sunPoint.clone().project(cam);
  }
  return { resize, render };
}
