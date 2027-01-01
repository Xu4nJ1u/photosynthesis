import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { sin, cos, PI, abs, max, hypot } = Math;
const { clamp, smoothstep, damp } = T.MathUtils;
const saffron = 0xffbd16,
  milk = 0xffefd2,
  honey = 0xcc9352,
  lining = 0x193635;
const mint = 0x65ffcf,
  amber = 0xffbd61,
  rubber = 0x355551;

// The mirror samples linear colour before the room's lens pass. Keep the
// warm key and cool bounce local to the doll, including in the dark aisle.
function porcelain() {
  return new T.ShaderMaterial({
    vertexShader: `
      attribute vec4 finish;
      varying vec4 coat;
      varying vec3 n, eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-p.xyz;
        coat=finish;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec4 coat;
      varying vec3 n, eye;
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        vec3 L=normalize(vec3(-.66,.83,.7));
        float key=max(0.,dot(N,L));
        float edge=1.-clamp(dot(N,V),0.,1.);
        float sheen=max(0.,dot(N,normalize(V+L)));
        float gloss=max(0.,-coat.a);
        vec3 light=vec3(.32,.31,.30)+vec3(1.14,.86,.58)*key;
        light+=vec3(.21,.31,.33)*max(0.,dot(N,vec3(.86,.33,.36)));
        vec3 c=coat.rgb*light;
        c+=vec3(1.,.84,.61)*(.11*pow(sheen,15.)+gloss*pow(sheen,85.));
        c+=pow(edge,3.)*mix(vec3(.08,.17,.17),vec3(.58,.33,.15),key);
        if(coat.a>0.) c=coat.rgb*coat.a;
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

// One indexed mesh per moving part. Negative finish values control the
// gloss of porcelain, brass and glass. Positive ones are luminous inlays.
function part(parent, material, x = 0, y = 0, z = 0) {
  const pieces = [];
  function add(g, color, finish = -0.28, paint) {
    g.deleteAttribute("uv");
    const pos = g.attributes.position;
    const data = new Float32Array(pos.count * 4);
    const base = new T.Color(color);
    for (let i = 0; i < pos.count; i++) {
      const c = paint
        ? paint(base, pos.getX(i), pos.getY(i), pos.getZ(i))
        : base;
      c.toArray(data, 4 * i);
      data[4 * i + 3] = finish;
    }
    g.setAttribute("finish", new T.BufferAttribute(data, 4));
    pieces.push(g);
  }
  function oval(color, x, y, z, w, h, d, tilt = 0, finish, segments = 20) {
    const g = new T.SphereGeometry(1, segments, segments / 2);
    add(g.scale(w, h, d).rotateZ(tilt).translate(x, y, z), color, finish);
  }
  function profile(color, points, depth = 1, z = 0) {
    const g = new T.LatheGeometry(
      points.map(([r, h]) => new T.Vector2(r, h)),
      36,
    );
    add(g.scale(1, 1, depth).translate(0, 0, z), color);
  }
  function stroke(color, radius, points, finish) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(
      new T.TubeGeometry(path, max(10, points.length - 1), radius, 6),
      color,
      finish,
    );
  }
  function mount() {
    const mesh = new T.Mesh(mergeGeometries(pieces), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    pieces.length = 0;
    return mesh;
  }
  return { add, oval, profile, stroke, mount };
}

// Slightly wider below the equator. The forehead and cheek engravings use
// the same surface equation so they follow the face all the way to the edge.
const centerY = 0.012,
  radiusY = 0.727,
  crown = centerY + radiusY;
function width(v) {
  return 0.967 * (1 + 0.19 * v * v - 0.052 * v);
}
function depth(v) {
  return 0.758 * (1 + 0.15 * v * v);
}
function faceZ(x, y) {
  const v = (y - centerY) / radiusY;
  return depth(v) * Math.sqrt(max(0, 1 - v * v - (x / width(v)) ** 2));
}

function helmet(face, inlay) {
  const shell = new T.SphereGeometry(1, 88, 56);
  const p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i);
    p.setXYZ(
      i,
      p.getX(i) * width(v),
      centerY + radiusY * v,
      p.getZ(i) * depth(v),
    );
  }
  shell.computeVertexNormals();
  face.add(shell, saffron, -0.35);
  // Recessed smoked-glass visor inside a raised seal and a sun visor lip.
  face.oval(0xa56014, 0, -0.024, 0.48, 0.867, 0.466, 0.332, 0, -0.15, 56);
  face.oval(lining, 0, -0.03, 0.503, 0.835, 0.439, 0.327, 0, -0.21, 56);
  face.oval(0x092629, 0, -0.03, 0.525, 0.801, 0.402, 0.316, 0, -0.49, 64);
  inlay(face, 2, 0, 0.511, faceZ, 0.1, 0.012, amber);
  inlay(face, 1, -0.653, -0.346, faceZ, 0.087, 0.011, mint);
  for (const f of [-1, 1]) {
    // A floating axle inside a stepped ceramic ear button.
    for (const [r, offset, h, color] of [
      [0.224, 0, 0.115, lining],
      [0.207, 0.062, 0.052, honey],
      [0.181, 0.1, 0.062, milk],
      [0.107, 0.13, 0.019, honey],
      [0.073, 0.144, 0.014, rubber],
    ]) {
      const drum = new T.CylinderGeometry(r, r, h, 32);
      drum.rotateX(PI / 2).rotateY(f * 1.08);
      face.add(
        drum.translate(f * (0.922 + 0.882 * offset), -0.018, 0.47 * offset),
        color,
      );
    }
  }
  face.oval(honey, 0, crown - 0.012, 0, 0.102, 0.034, 0.102);
  face.oval(lining, 0, crown + 0.009, 0, 0.061, 0.018, 0.061);
}

function shoot(head, mat) {
  const bud = part(head, mat, 0, crown + 0.008, 0);
  bud.stroke(0x709135, 0.016, [
    [0, 0, 0],
    [0.011, 0.043, 0],
    [0.005, 0.076, 0],
  ]);
  for (const f of [-1, 1]) {
    // Taper both ends and curl the blade along its midrib.
    const leaf = new T.SphereGeometry(1, 16, 20);
    const p = leaf.attributes.position,
      vein = [];
    const length = f > 0 ? 0.335 : 0.264;
    function center(t) {
      return [
        0.005 + f * length * t,
        0.064 + (f > 0 ? 0.095 : 0.049) * t + 0.066 * sin(PI * t),
        0.044 * t,
      ];
    }
    for (let i = 0; i < p.count; i++) {
      const t = (1 + p.getY(i)) / 2;
      const [x, y, z] = center(t),
        w = p.getX(i) * sin(PI * t) ** 0.28;
      p.setXYZ(
        i,
        x,
        y + w * 0.069,
        z + 0.054 * w - 0.04 * abs(w) - f * 0.015 * p.getZ(i),
      );
    }
    leaf.computeVertexNormals();
    bud.add(leaf, f > 0 ? 0x96ce46 : 0x66b249, -0.08);
    for (let k = 0; k <= 8; k++) {
      const [x, y, z] = center(k / 9);
      vein.push([x, y, z + 0.015 * sin((PI * k) / 9)]);
    }
    bud.stroke(0xcdeb73, 0.005, vein);
  }
  return bud.mount();
}

export function seedling(scene, shape) {
  const root = new T.Group();
  root.visible = false;
  scene.add(root);
  const mat = porcelain();
  const lines = Array.from({ length: 6 }, (_, n) =>
    shape(n).filter((_, i) => i % 6 === 0),
  );
  function inlay(piece, n, x, y, z, size, radius, color = mint) {
    const points = lines[n].map(([u, v]) => {
      const a = x + u * size,
        b = y - v * size;
      return [a, b, typeof z === "function" ? z(a, b) : z];
    });
    if (typeof z === "function") {
      piece.stroke(color === mint ? lining : 0x925329, radius * 1.95, points);
      for (const p of points) p[2] += 0.028;
    }
    piece.stroke(color, radius, points, 1.23);
  }
  const face = part(root, mat, 0, 3.27);
  helmet(face, inlay);
  const head = face.mount(),
    sprout = shoot(head, mat);
  const lips = part(head, mat, 0, -0.182, 0.831);
  lips.stroke(
    mint,
    0.014,
    [
      [-0.077, 0.016, 0],
      [0, -0.015, 0],
      [0.077, 0.016, 0],
    ],
    1.12,
  );
  const smile = lips.mount(),
    eyes = [];
  for (const f of [-1, 1]) {
    const eye = part(head, mat, f * 0.333, 0, 0.816);
    eye.oval(0x142a2c, 0, 0, -0.019, 0.174, 0.174, 0.043, 0, -0.29, 32);
    inlay(eye, 0, 0, 0, 0.022, 0.126, 0.021);
    eye.oval(0x42b9af, 0, 0, 0.025, 0.067, 0.067, 0.018, 0, 0.91);
    eye.oval(0xf4ffef, -0.039, 0.051, 0.046, 0.028, 0.028, 0.012, 0, 1.8);
    const lens = eye.mount();
    lens.rotation.y = f * 0.18;
    eyes.push(lens);
  }

  // Wide pressure vessel with an inset belly hatch and a floating collar.
  const torso = part(root, mat, 0, 1.8);
  torso.profile(
    saffron,
    [
      [0, -1.05],
      [0.4, -1.02],
      [0.67, -0.914],
      [0.871, -0.712],
      [0.99, -0.484],
      [1.018, -0.277],
      [0.99, -0.074],
      [0.909, 0.15],
      [0.78, 0.367],
      [0.65, 0.593],
      [0.54, 0.738],
      [0.435, 0.799],
      [0.2, 0.82],
      [0, 0.82],
    ],
    0.92,
  );
  torso.oval(0xbd7011, 0, -0.222, 0.554, 0.767, 0.787, 0.45, 0, -0.18, 56);
  torso.oval(milk, 0, -0.216, 0.58, 0.748, 0.763, 0.447, 0, -0.11, 56);
  // The receiver lives at the top of the removable cream hatch.
  torso.oval(honey, 0, 0.118, 0.961, 0.314, 0.156, 0.07);
  torso.oval(lining, 0, 0.118, 0.98, 0.299, 0.14, 0.062);
  inlay(torso, 3, 0, 0.118, 1.049, 0.205, 0.014, amber);
  for (let i = -2; i <= 2; i++) {
    const x = 0.077 * i;
    torso.oval(honey, x, -0.65, 0.951 - x * x * 0.47, 0.019, 0.046, 0.018);
  }
  torso.oval(lining, 0, 0.649, 0.596, 0.258, 0.113, 0.106);
  inlay(torso, 5, 0, 0.649, 0.712, 0.159, 0.016);
  const body = torso.mount();

  const limbs = [];
  for (const f of [-1, 1]) {
    const upper = part(body, mat, f * 0.99, 0.24);
    upper.oval(lining, 0, -0.153, 0, 0.178, 0.347, 0.178);
    upper.oval(saffron, 0, -0.052, 0, 0.238, 0.258, 0.249, 0, -0.25, 28);
    upper.oval(rubber, 0, -0.05, 0.217, 0.115, 0.166, 0.056);
    inlay(upper, 4, 0, -0.05, 0.278, 0.116, 0.012);
    upper.oval(honey, 0, -0.313, 0, 0.166, 0.048, 0.169);
    const arm = upper.mount();
    const lower = part(arm, mat, 0, -0.436);
    lower.oval(lining, 0, 0, 0, 0.156, 0.164, 0.158);
    lower.oval(honey, f * 0.145, 0, 0, 0.023, 0.078, 0.078);
    lower.oval(saffron, 0, -0.205, 0, 0.203, 0.222, 0.21, 0, -0.25, 24);
    lower.oval(honey, 0, -0.355, 0, 0.165, 0.054, 0.163);
    lower.oval(lining, 0, -0.402, 0, 0.117, 0.086, 0.119);
    const elbow = lower.mount();
    const palm = part(elbow, mat, 0, -0.436);
    palm.oval(saffron, 0, -0.117, 0, 0.189, 0.169, 0.133);
    palm.oval(0xeab683, 0, -0.139, -0.097, 0.124, 0.104, 0.044);
    for (let i = 0; i < 4; i++) {
      const u = i - 1.5,
        h = [0.116, 0.132, 0.121, 0.098][i];
      palm.oval(
        saffron,
        f * u * 0.092,
        -0.185 - h * 0.65,
        -0.021,
        0.054,
        h,
        0.066,
        f * u * 0.093,
      );
    }
    palm.oval(
      saffron,
      -f * 0.173,
      -0.153,
      -0.077,
      0.071,
      0.119,
      0.075,
      -f * 0.65,
    );
    const hand = palm.mount();

    const thigh = part(root, mat, f * 0.4, 1.21);
    thigh.oval(lining, 0, -0.193, 0, 0.209, 0.33, 0.208);
    thigh.oval(milk, 0, -0.181, 0, 0.241, 0.208, 0.246);
    const hip = thigh.mount();
    const shin = part(hip, mat, 0, -0.425);
    shin.oval(lining, 0, 0, 0, 0.202, 0.197, 0.202);
    shin.oval(honey, 0, 0, 0.171, 0.117, 0.117, 0.046);
    shin.oval(saffron, 0, 0, 0.186, 0.085, 0.085, 0.044);
    shin.oval(saffron, 0, -0.264, 0, 0.228, 0.214, 0.242);
    const knee = shin.mount();
    const shoe = part(knee, mat, 0, -0.425);
    shoe.profile(
      lining,
      [
        [0, -0.41],
        [0.242, -0.41],
        [0.296, -0.378],
        [0.302, -0.315],
        [0.29, -0.28],
        [0, -0.28],
      ],
      1.43,
      0.103,
    );
    shoe.profile(
      honey,
      [
        [0.287, -0.333],
        [0.307, -0.319],
        [0.306, -0.292],
        [0.287, -0.28],
      ],
      1.43,
      0.103,
    );
    shoe.profile(
      saffron,
      [
        [0.292, -0.297],
        [0.305, -0.264],
        [0.3, -0.18],
        [0.27, -0.102],
        [0.212, -0.048],
        [0, -0.032],
      ],
      1.43,
      0.103,
    );
    shoe.oval(saffron, 0, -0.074, -0.024, 0.267, 0.202, 0.286);
    shoe.oval(honey, 0, 0.044, -0.02, 0.266, 0.049, 0.268);
    const boot = shoe.mount();
    limbs.push({ f, arm, elbow, hand, hip, knee, boot });
  }

  const dir = new T.Vector3();
  let previous,
    still = 0,
    reach = 0;
  function pose(camera, t, walk) {
    camera.getWorldDirection(dir);
    const yaw = Math.atan2(dir.x, dir.z),
      pos = camera.position;
    root.rotation.y = yaw;
    root.position.set(pos.x - 0.86 * sin(yaw), 0, pos.z - 0.86 * cos(yaw));
    const dt = previous == null ? 0 : t - previous;
    previous = t;
    const near = hypot(2.35 - pos.x, 22.35 - pos.z) < 4.75;
    if (dt < 0 || dt > 0.4) still = reach = 0;
    still =
      near && dir.z > 0.72 && walk < 0.08 ? still + clamp(dt, 0, 0.15) : 0;
    const inspect =
      smoothstep(still, 0.48, 1.56) * (1 - smoothstep(still, 4.2, 5.7));
    reach = damp(reach, inspect, 7, clamp(dt, 0, 0.15));
    const pitch = -clamp(Math.asin(clamp(dir.y, -1, 1)), -0.39, 0.42);
    const breath = sin(2.56 * t),
      phase = t * 8;
    body.position.y = 1.8 + 0.009 * breath;
    head.position.y = pos.y + 0.17 * sin(pitch);
    head.position.z = 0.17 * (1 - cos(pitch));
    head.rotation.set(
      pitch + 0.072 * reach,
      0.095 * reach,
      0.018 * sin(1.7 * t) - 0.069 * reach,
    );
    sprout.rotation.z = 0.096 * sin(2.1 * t) + 0.071 * walk * sin(phase - 0.4);
    sprout.rotation.x = 0.084 * cos(2.67 * t) - 0.2 * pitch;
    const blink = (t + 0.31 * sin(t * 0.77)) % 4.27;
    for (const eye of eyes)
      eye.scale.y = 0.065 + 0.935 * smoothstep(abs(blink - 2.39), 0.016, 0.118);
    smile.scale.y = 0.94 + 0.08 * breath + 0.53 * reach;
    for (const { f, arm, elbow, hand, hip, knee, boot } of limbs) {
      const lift = f > 0 ? reach : 0;
      const swing = f * walk * sin(phase);
      arm.rotation.set(
        0.34 * swing - 0.28 - 1.08 * lift,
        0.38 * lift,
        f * (0.34 - 0.23 * lift + 0.014 * breath),
        "YZX",
      );
      elbow.rotation.x = -0.192 - 1.21 * lift;
      hand.rotation.set(
        -0.23 * lift,
        f * (0.44 - 0.64 * lift),
        lift * (0.14 + 0.076 * sin(2.8 * t)),
      );
      // Solve the two equal links from the ankle target. The stance foot
      // stays level at y=0 while the opposite boot clears the floor.
      const step = 0.226 * swing;
      const drop = 0.8 - 0.12 * walk * max(0, f * cos(phase));
      const bend = Math.acos(clamp(hypot(step, drop) / 0.85, 0, 1));
      hip.rotation.x = -Math.atan2(step, drop) - bend;
      knee.rotation.x = 2 * bend;
      boot.rotation.x = -hip.rotation.x - knee.rotation.x;
    }
  }
  return { root, pose };
}
