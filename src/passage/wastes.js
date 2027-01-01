import * as T from "three";

const { sin, cos, PI } = Math;
const V = (x, y, z) => new T.Vector3(x, y, z);
const sun = V(0.065, 0.168, 1).normalize();
const vertex = `
  varying vec3 world;
  varying vec3 paint;
  void main(){
    world = position;
    paint = color;
    gl_Position = projectionMatrix * viewMatrix * vec4(position,1.);
  }`;

// All radiance here is linear. The room's exposure and lens pass run afterwards.
const air = `
  uniform sampler2D grain;
  uniform vec3 sun;
  uniform float time;
  float noiseAt(vec2 p){ return texture2D(grain,(p+.5)/256.).r; }
  float billow(vec2 p){
    return .53*noiseAt(p)+.26*noiseAt(p*2.14)+.14*noiseAt(p*4.31)+.07*noiseAt(p*9.8);
  }
  vec3 horizon(vec3 ray){
    float a = length(ray-sun);
    return vec3(.82,.411,.174)+vec3(.78,.49,.18)*exp(-3.25*a);
  }
  // The metal trim covers the small tolerance around the 3.03 m opening.
  bool throughWindow(vec3 dir){
    vec2 atWall = (cameraPosition.xy-vec2(2.2,3.98))*dir.z - (cameraPosition.z+4.)*dir.xy;
    return length(atWall) < -3.1*dir.z;
  }
  vec3 skyColor(vec3 ray){
        float h = max(ray.y,0.);
        float d = length(ray-sun);
        vec2 p = ray.xz/(h+.13)*vec2(2.,3.4);
        p.x -= time*.023;
        float roll = billow(p);
        float dust = billow(p*3.2+roll*2.6);
        float veil = smoothstep(.34,.78,roll*.54+dust*.46);
        float scatter = exp(-d*4.);
        vec3 c = mix(horizon(ray),vec3(.136,.118,.116),1.-exp(-h*2.45));
        c = mix(c,vec3(.27,.128,.076)+scatter*vec3(.45,.22,.06),veil*smoothstep(.03,.48,h)*.88);
        c += vec3(.63,.32,.086)*scatter*(1.-veil*.6);
        c += vec3(1.,.74,.34)*.56*exp(-d*11.);
        c += vec3(3.65,2.95,1.8)*(1.-smoothstep(.053,.056,d))*(1.-veil*.71);
        return c;
  }`;

function sky(uniforms) {
  const dome = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      vertexShader: `varying vec3 direction;
      void main(){
        // The mirror projects from an off-axis eye through its silvered rectangle.
        vec2 slope = (position.xy + projectionMatrix[2].xy) / vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        direction = vec3(slope,-1.) * mat3(viewMatrix);
        gl_Position = vec4(position.xy,1.,1.);
      }`,
      fragmentShader:
        air +
        `
      varying vec3 direction;
      uniform bool gateOpen;
      void main(){
        vec3 ray = normalize(direction);
        if(!throughWindow(ray)){
          if(!gateOpen) discard;
          if(cameraPosition.z < 23. && cameraPosition.z+90.*ray.z < 23.) discard;
          if(ray.z < 0. && cameraPosition.y + (23.-cameraPosition.z)*ray.y/ray.z < 8.5) discard;
        }
        gl_FragColor = vec4(skyColor(ray),1.);
      }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = 100;
  return dome;
}

const surface =
  air +
  `
  varying vec3 world;
  varying vec3 paint;
  uniform sampler2D imprint;
  void main(){
    vec3 ray = world-cameraPosition;
    float dist = length(ray);
    ray /= dist;
    bool basin = world.z < 0.;
    if(basin && !throughWindow(ray)) discard;
    vec3 n = normalize(cross(dFdx(world),dFdy(world)));
    vec3 light = normalize(vec3(.19,.42,1.));
    vec3 c;
    #ifdef SAND
      vec2 p = world.xz;
      float patchy = billow(p*1.21);
      float grit = noiseAt(p*25.);
      float ripples = noiseAt(p*vec2(1.5,14.)+patchy*2.8);
      float wind = smoothstep(.27,.72,patchy*.6+ripples*.22+grit*.18);
      c = mix(vec3(.222,.119,.067),vec3(.64,.362,.147),wind);
      vec2 uv = vec2(p.x+30., basin ? -4.-p.y : p.y-23.)/60.;
      float trace = texture2D(imprint,uv).r;
      float weight = 1.-smoothstep(.43,.5,max(abs(uv.x-.5),uv.y-.5));
      c *= mix(1.,trace,weight);
      c *= .48+1.36*max(0.,dot(n,light));
      c += vec3(.021,.017,.013);
    #else
      vec2 p = vec2(world.x+.74*world.z,world.y+.31*world.z-.42*world.x);
      float pits = noiseAt(p*21.);
      float stain = billow(p*vec2(3.2,.61));
      float wear = .36+.74*stain+.28*pits;
      c = paint * (vec3(.18,.182,.215)+vec3(.16,.11,.06)*n.y+vec3(1.55,1.04,.49)*max(dot(n,light),0.));
      c *= wear * (.62+.38*smoothstep(-.1,.56,world.y));
      c += vec3(.076,.031,.009)*smoothstep(.57,.84,stain)*pits;
    #endif
    // Wind-blown sand fills the hollows first and briefly hides the lower floors.
    float drift = billow(vec2(world.x*.11+world.z*.04-time*.27,world.y*.9+world.z*.08));
    float low = (1.-smoothstep(.15,4.7,world.y))*smoothstep(4.,32.,dist);
    float depth = .000175*dist*dist+.0029*dist + low*(.16+1.27*smoothstep(.31,.79,drift));
    vec3 haze = horizon(ray)*mix(.63,1.,smoothstep(28.,84.,dist));
    if(basin){
      // Streamers of windblown sand cut across the foot of the viaduct.
      float gust = billow(vec2(world.x*.16-time*.68,world.y*3.6+world.z*.18)+drift);
      depth += .54*smoothstep(.42,.79,gust)*low;
      // The same sky on both sides of the far clip, even on tall silhouettes.
      haze = mix(haze,skyColor(ray),smoothstep(48.,84.,dist));
    }
    c = mix(c,haze,1.-exp(-depth)*(1.-smoothstep(64.,88.,dist)));
    gl_FragColor = vec4(c,1.);
  }`;

// Indexed, flat-shaded geometry. All static ruins share one draw and never enter
// the room's shadow map. The foreground shadows are projected once onto the sand.
function batch(uniforms, sand = false) {
  const xyz = [],
    rgb = [],
    index = [],
    tint = new T.Color();
  function add(points, faces, color) {
    const base = xyz.length / 3;
    tint.set(color);
    for (const v of points) {
      xyz.push(v.x, v.y, v.z);
      rgb.push(tint.r, tint.g, tint.b);
    }
    for (const i of faces) index.push(i + base);
  }
  function mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(index);
    return new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms,
        vertexColors: true,
        side: T.DoubleSide,
        defines: sand ? { SAND: 1 } : {},
        vertexShader: vertex,
        fragmentShader: surface,
      }),
    );
  }
  return { add, mesh };
}

function elevation(x, z) {
  const f = T.MathUtils.smoothstep(z, 30, 43);
  const edge = T.MathUtils.smoothstep(Math.abs(x + 3), 9, 21);
  const bank =
    sin(0.31 * x + 0.12 * z) +
    0.55 * sin(0.55 * z - 0.23 * x) +
    0.21 * cos(x * 0.8 + z * 0.49);
  return (
    -0.022 +
    T.MathUtils.smoothstep(z, 23, 30) * edge * 0.64 +
    f * (0.43 + 0.66 * bank + edge * 1.15 + 0.25 * cos(z * 0.81 + x * 0.27)) +
    T.MathUtils.smoothstep(z, 52, 78) * (2.3 + 1.7 * sin(x * 0.173 + z * 0.32))
  );
}

// A dune field against the window wall, with a wind-scoured trough between
// the close bank and the piers. The outer rows extend past the 90 m far clip.
function basinHeight(x, z) {
  const d = -4 - z;
  const crest = sin(x * 0.42 + d * 0.59 + 1.15 * sin(x * 0.32 - d * 0.19));
  return (
    -0.09 +
    T.MathUtils.smoothstep(d, 0, 3) *
      (0.51 + 0.37 * crest + 0.14 * sin(x * 0.52 - d * 1.13)) +
    T.MathUtils.smoothstep(d, 4, 11) *
      (0.52 + 0.68 * sin(x * 0.21 - d * 0.35) + 0.44 * crest) +
    T.MathUtils.smoothstep(d, 24, 52) * (1.6 + 1.27 * cos(x * 0.16 + d * 0.26))
  );
}

function ground(uniforms, basin = false) {
  const land = batch(uniforms, true);
  const cols = 136,
    rows = 90,
    points = [],
    faces = [];
  for (let j = 0; j <= rows; j++) {
    const z = basin
      ? -4.02 - (0.17 + j * 0.01) * j
      : 23 + (0.45 + j * 0.0065) * j;
    for (let i = 0; i <= cols; i++) {
      const t = i - cols / 2;
      const x = basin
        ? 2.2 + t * (0.21 + 0.00028 * t * t)
        : -3 + t * (0.55 + 0.000197 * t * t);
      const k = points.length;
      points.push(V(x, basin ? basinHeight(x, z) : elevation(x, z), z));
      if (i && j)
        faces.push(k - cols - 2, k - 1, k, k, k - cols - 1, k - cols - 2);
    }
  }
  land.add(points, faces, 0xffffff);
  return land.mesh();
}

const iron = 0x544640,
  coal = 0x342f30,
  rust = 0x9b4b22,
  cement = 0xa48a70,
  bone = 0xe7c08b,
  ochre = 0xe0862e,
  slate = 0x465050;
const faces = [
  0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2,
  6, 0, 6, 4, 1, 5, 7, 1, 7, 3,
];
const corners = Array.from({ length: 8 }, (_, i) =>
  V(i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5),
);

function ruins(uniforms, rand, ctx, basin = false) {
  const out = batch(uniforms);
  const r = (a, b) => a + (b - a) * rand();
  const pick = (colors) => colors[Math.floor(rand() * colors.length)];
  const up = V(0, 1, 0);
  // Local coordinates let a collapsed section take its fittings with it.
  let frame = new T.Matrix4();
  function local(x, y, z, rx, ry, rz, fn) {
    const prev = frame;
    frame = prev
      .clone()
      .multiply(
        new T.Matrix4()
          .makeRotationFromEuler(new T.Euler(rx, ry, rz))
          .setPosition(x, y, z),
      );
    fn();
    frame = prev;
  }
  function polygon(points, indices, color) {
    for (const v of points) v.applyMatrix4(frame);
    out.add(points, indices, color);
  }
  function block(p, w, h, d, c, q) {
    const points = corners.map((v) => {
      const a = V(v.x * w, v.y * h, v.z * d);
      if (q) a.applyQuaternion(q);
      return a.add(p);
    });
    polygon(points, faces, c);
    const a = points[0];
    if (
      (basin ? a.z < -52 : a.z < 23.6 || a.z > 57) ||
      Math.abs(a.x) > 28 ||
      a.y > 18 ||
      Math.max(w, h, d) < 0.14
    )
      return;
    const baseY = basin ? basinHeight(a.x, a.z) : 0;
    for (const side of [
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [0, 4, 6, 2],
      [1, 5, 7, 3],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
    ]) {
      ctx.beginPath();
      for (const i of side) {
        const v = points[i],
          height = Math.max(0, v.y - baseY);
        ctx.lineTo(v.x - 0.45 * height, v.z - 2.38 * height);
      }
      ctx.fill();
    }
  }
  function box(x, y, z, w, h, d, c, rz = 0, ry = 0, rx = 0) {
    block(
      V(x, y, z),
      w,
      h,
      d,
      c,
      rx || ry || rz
        ? new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz))
        : null,
    );
  }
  function strut(a, b, width, c, depth = width) {
    const dir = b.clone().sub(a),
      h = dir.length();
    block(
      a.clone().lerp(b, 0.5),
      width,
      h,
      depth,
      c,
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    );
  }
  function wire(a, b, sag, width = 0.034, c = coal) {
    let p = a;
    const steps = Math.min(28, Math.ceil(6 + a.distanceTo(b) * 0.54));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps,
        v = a.clone().lerp(b, t);
      v.y -= 4 * sag * t * (1 - t);
      strut(p, v, width, c);
      p = v;
    }
  }

  if (basin) {
    basinRuins({ local, box, strut, wire, tower, deck, r, pick });
    return out.mesh();
  }

  // The room's structural wall ends at z=23.44. Leave clearance for the
  // camera at z=23.72 even beside the exposed wall panels.
  for (const sign of [-1, 1]) {
    box(-4.5 + sign * 51.8, 4, 23.38, 100, 10, 0.16, iron);
    for (let i = 0; i < 13; i++) {
      const x = -4.5 + sign * (3.82 + i * 4);
      box(x, 4, 23.48, 3.96, 9, 0.07, pick([cement, 0x897865, 0x856f60]));
      box(x, 0.28, 23.51, 3.96, 0.55, 0.12, slate);
      box(x, 5.56, 23.51, 3.96, 0.31, 0.11, rust);
      for (const dx of [-1.7, 1.7])
        for (const y of [0.94, 4.86, 7.6])
          box(x + dx, y, 23.51, 0.097, 0.097, 0.073, coal);
      if (i % 3 === 1) box(x + sign * 1.98, 4.7, 23.51, 0.44, 9.5, 0.19, iron);
    }
    const jamb = -4.5 + sign * 1.98;
    box(jamb, 2.52, 23.51, 0.34, 5.04, 0.18, slate);
    for (let i = 0; i < 6; i++)
      box(
        jamb,
        0.56 + i * 0.28,
        23.607,
        0.285,
        0.127,
        0.02,
        ochre,
        sign * 0.34,
      );
  }
  box(-4.5, 6.95, 23.38, 3.61, 4.1, 0.16, iron);
  box(-4.5, 5.15, 23.51, 4.36, 0.49, 0.32, slate);
  box(-4.5, 5.08, 23.68, 2.85, 0.073, 0.045, bone);
  box(-4.5, 8.76, 23.43, 200, 0.56, 0.45, coal);
  wire(V(-11, 8.55, 23.72), V(3, 8.55, 23.72), 2.62, 0.065);

  // Skyline of buildings sheared through their floor plates. The exposed
  // cores, empty bays and torn columns leave real gaps against the sky.
  function tower(x, z, w, floors, lean, turn) {
    const d = w * r(0.58, 1.08),
      h = r(1.42, 2.08),
      side = rand() < 0.5 ? -1 : 1;
    const wall = pick([cement, iron, 0x796a61, 0x614f46, slate]);
    local(x, -2, z, r(-0.14, 0.14), turn, lean, () => {
      const core = floors * h + r(-1.2, 2.4);
      box(-side * w * 0.29, core / 2, 0, w * 0.35, core, d * 0.85, wall);
      box(0, core * 0.31, d * 0.17, w * 0.86, core * 0.62, d * 0.5, coal);
      if (rand() < 0.4)
        box(-side * w * 0.31, core + 1.36, 0, 0.12, 3, 0.12, iron);
      const bays = Math.max(3, Math.round(w / 1.45));
      for (let i = 0; i < floors; i++) {
        const y = h * i,
          loss = Math.max(0, i / floors - 0.57) * w * r(0.22, 1.69);
        const length = w - loss;
        box(
          (-side * loss) / 2,
          y,
          0,
          length,
          h * r(0.13, 0.31),
          d,
          wall,
          i > floors - 3 ? r(-0.064, 0.064) : 0,
        );
        for (let k = 0; k <= bays; k++) {
          const offset = (w * k) / bays;
          if (offset > length || (i > floors * 0.51 && rand() < 0.25)) continue;
          const height = i === floors - 1 ? r(0.11, 1.21) * h : h;
          const wide = rand() < 0.21;
          box(
            side * (offset - w / 2),
            y + height / 2,
            -d * 0.43,
            wide ? 0.79 : 0.21,
            height,
            wide ? 0.44 : 0.25,
            wall,
          );
        }
        if (i > floors * 0.6 && rand() < 0.54)
          box(
            side * (length - w / 2),
            y - 0.67,
            -d * 0.38,
            0.11,
            1.67,
            0.09,
            rust,
            r(-0.39, 0.39),
          );
      }
    });
  }
  for (let i = 0; i < 27; i++) {
    const a = -1.46 + i * 0.112 + r(-0.03, 0.03),
      radius = r(54, 72);
    if (Math.abs(a - 0.06) < 0.176) continue;
    tower(
      -4.5 + sin(a) * radius,
      28 + cos(a) * radius,
      r(4, 9),
      Math.floor(r(6, 17)),
      r(-0.31, 0.25),
      r(-0.66, 0.66),
    );
  }
  tower(-30, 59, 8, 12, 0.21, 0.43);
  tower(-36, 51, 7, 9, -0.58, -0.24);
  tower(-23, 65, 5, 8, -0.16, 0.35);
  tower(31, 51, 10, 11, -0.16, -0.32);
  tower(18, 66, 8, 7, 0.58, 0.31);

  // An abandoned circular solar concentrator, echoing the round window.
  local(11.6, 10.3, 63, -0.28, -0.32, 0.12, () => {
    const rim = (t, r, z = 0) => V(r * cos(t), r * sin(t), z);
    const step = PI / 32;
    for (let i = 0; i < 64; i++) {
      if ((i >= 8 && i <= 12) || i === 35 || i === 36) continue;
      const a = i * step,
        b = a + step;
      for (const z of [-0.85, 0.85]) {
        strut(rim(a, 10, z), rim(b, 10, z), 0.35, iron);
        strut(rim(a, 8.9, z), rim(b, 8.9, z), 0.21, rust);
        strut(rim(a, 10, z), rim(b, 8.9, z), 0.105, coal);
      }
      strut(rim(a, 10, -0.85), rim(a, 10, 0.85), 0.18, iron);
      if (rand() < 0.78) {
        const inner = rand() < 0.21 ? r(6.55, 8.9) : 8.62;
        polygon(
          [
            rim(a, 10.16, -1),
            rim(b, 10.16, -1),
            rim(b, inner, -1),
            rim(a, inner + 0.14, -1),
          ],
          [0, 1, 2, 0, 2, 3],
          pick([iron, slate, rust, 0x775541]),
        );
      }
      if (i % 8 === 0) strut(rim(a, 8.9), rim(a, r(5.2, 7.2)), 0.22, coal);
    }
    for (let i = 0; i < 4; i++)
      wire(
        rim(13 * step, 9.1 + i * 0.24),
        rim(13 * step, 9.1 + i * 0.24).add(V(0.55, -r(1.7, 5), 0.2)),
        0.22,
        0.06,
      );
    strut(rim(7 * step, 9.7), rim(4.78, 9.3), 0.25, iron);
    for (const sign of [-1, 1]) {
      strut(V(sign * 7, -11, 0), V(sign * 4, -7.9, 0), 1.46, cement, 3.1);
      strut(V(sign * 11, -12, 0), V(sign * 9, -3, 0), 0.65, iron, 1.2);
    }
  });

  // Fractured viaduct. Broken rebar, lamp standards and the underside ribs
  // are attached to the same tilted deck as the parapets.
  function deck(x, y, z, length, yaw, tilt, supports) {
    local(x, y, z, 0, yaw, tilt, () => {
      box(0, 0, 0, length, 0.65, 4.1, cement);
      for (const sign of [-1, 1]) {
        box(0, -0.54, sign * 1.31, length, 0.56, 0.49, iron);
        box(0, 0.42, sign * 1.95, length, 0.31, 0.32, iron);
        for (let t = -length / 2 + 0.37; t < length / 2; t += 1.45) {
          const p = V(t, 0.56, sign * 1.96);
          if (rand() < 0.15) continue;
          strut(p, p.clone().add(V(0, 0.53, 0)), 0.075, coal);
          if (t + 1.44 < length / 2)
            box(t + 0.73, 1.06, sign * 1.96, 1.53, 0.085, 0.072, iron);
        }
        for (let i = 0; i < 8; i++) {
          const a = V((sign * length) / 2, r(-0.29, 0.28), r(-1.88, 1.88));
          strut(
            a,
            a
              .clone()
              .add(V(sign * r(0.27, 1.45), r(-0.54, 0.19), r(-0.31, 0.34))),
            r(0.028, 0.065),
            iron,
          );
        }
      }
      for (let t = -length / 2 + 2; t < length / 2; t += 7.7) {
        const tip = V(t + r(-0.59, 0.59), r(2.9, 4.57), 1.83);
        strut(V(t, 0.32, 1.83), tip, 0.096, coal);
        strut(tip, tip.clone().add(V(0, 0.22, -1)), 0.09, iron);
        box(tip.x, tip.y + 0.18, 0.79, 0.26, 0.17, 0.59, coal);
      }
      for (const t of supports) {
        box(t, -0.86, 0, 1.8, 0.59, 4, cement);
        for (const side of [-1, 1])
          strut(V(t, -3.36, 0), V(t, -1.06, side * 1.56), 0.83, cement, 1.1);
        box(t, -6.61, 0, 1.4, 8, 1.52, cement);
        box(t, -3.05, 0, 1.56, 0.26, 1.7, iron);
      }
    });
  }
  deck(18, 6.51, 42, 35, 0.49, -0.068, [-12, -3, 7, 15]);
  deck(-17, 2.58, 53, 22, 0.27, -0.315, []);
  deck(-33, 6.49, 55.7, 10, -0.09, 0.02, [-2]);
  wire(V(2.65, 7.45, 49.23), V(6, 0.49, 47), 2, 0.067);

  // Listing transmission mast. The lines go slack at the fractured crossarms.
  local(-16.1, -0.71, 46, 0.074, 0.14, -0.246, () => {
    const levels = [0, 4.4, 8.1, 11.32, 14, 16.8];
    const widths = [2.16, 1.39, 0.77, 0.76, 0.49, 0.19];
    const leg = (i, j) =>
      V(
        (j === 0 || j === 3 ? -1 : 1) * widths[i],
        levels[i],
        j < 2 ? -widths[i] : widths[i],
      );
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4;
        strut(leg(i, j), leg(i + 1, j), 0.138, iron);
        strut(leg(i, j), leg(i, k), 0.119, iron);
        strut(leg(i, j), leg(i + 1, k), 0.071, rust);
        strut(leg(i, k), leg(i + 1, j), 0.073, coal);
      }
    for (let i = 2; i <= 4; i++)
      for (const sign of [-1, 1]) {
        const reach = sign * (i === 3 ? 4.67 : 3.36),
          y = levels[i];
        const end = V(reach, y, 0);
        for (const k of [0, 1]) {
          strut(leg(i, k), end, 0.11, iron);
          strut(leg(i + 1, k), end, 0.096, coal);
        }
        strut(end, V(reach, y - 0.77, 0), 0.062, iron);
        for (let j = 1; j <= 4; j++)
          box(reach, y - 0.12 * j, 0, 0.24, 0.065, 0.24, slate);
        const start = V(reach, y - 0.77, 0);
        if (sign < 0) wire(start, V(-24, y - 3, -17), r(2.8, 5.7), 0.044);
        else if (i === 4) wire(start, V(-0.5, 1, 2), 2.54, 0.042);
        else wire(start, V(11, -2, -6), r(1.88, 3.26), 0.043);
      }
  });

  // The last intact strips of the loading apron run out into sand.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = -4.5 + sign * 1.52,
        z = 23.8 + 1.61 * i;
      box(x, 0.005, z, 0.14, 0.055, 1.59, iron);
      box(x + sign * 0.045, 0.037, z, 0.036, 0.012, 1.56, cement);
      box(x, 0.025, z + 0.64, 0.34, 0.046, 0.12, coal);
      if (i < 4)
        box(x + sign * 0.36, 0.009, z, 0.11, 0.028, r(0.62, 1.21), ochre);
    }
    for (let i = 0; i < 5; i++) {
      box(
        -4.5 + sign * 0.72,
        -0.094,
        23.84 + 1.63 * i,
        1.41,
        0.213,
        1.6,
        pick([0xa4917c, 0x958371, 0x8f8472]),
        0,
        0,
        r(-0.009, 0.009),
      );
    }
  }
  // Tipped tank wagon, with broken straps and an open inspection hatch.
  local(3.9, 0.68, 35.5, 0.11, 0.53, -0.29, () => {
    for (let j = 0; j < 24; j++) {
      const a = (j * PI) / 12;
      if (j === 4 || j === 5) continue;
      box(
        0,
        cos(a) * 1.31,
        sin(a) * 1.31,
        5.67,
        0.095,
        0.353,
        pick([rust, 0x8f4d33, 0xa56039]),
        0,
        0,
        a,
      );
      for (const x of [-2.8, -1.65, 1.7, 2.8])
        box(x, cos(a) * 1.38, sin(a) * 1.38, 0.13, 0.111, 0.38, iron, 0, 0, a);
      const disk = (t) => V(-2.825, cos(t) * 1.28, sin(t) * 1.28);
      polygon([disk(a), disk(a + PI / 12), V(-2.825, 0, 0)], [0, 1, 2], iron);
    }
    box(0, 1.34, 0, 0.93, 0.21, 0.87, coal);
    box(0.6, 1.78, 0, 0.89, 0.09, 0.86, iron, 1.31);
    box(0, -1.38, 0, 6, 0.37, 2.28, coal);
    for (let j = -2; j <= 2; j++)
      box(j * 0.22, 0.26, -1.31, 0.105, 0.48, 0.061, bone, 0.36);
  });
  for (const [x, z, lean] of [
    [-10, 33, 0.38],
    [-13.6, 34, -0.42],
    [-16, 28, 0.18],
    [9, 27, -0.19],
  ]) {
    local(x, 0, z, 0, r(-0.6, 0.6), lean, () => {
      box(0, 0.79, 0, 0.14, 2.59, 0.14, iron);
      box(0, 1.12, 0, 2.64, 0.5, 0.128, coal);
      for (let i = -3; i <= 3; i++)
        box(i * 0.35, 1.12, -0.071, 0.17, 0.49, 0.018, ochre, 0.39);
    });
  }
  wire(V(-10.7, 1.52, 33), V(-13.1, 1.71, 34), 1.14, 0.06);
  wire(V(-13.1, 1.71, 34), V(-16.4, 1.7, 28), 1.43, 0.048);

  // Rubble fans, rebar and dry grass collect outside the walkable rectangle.
  const rock = new T.IcosahedronGeometry(1).getAttribute("position");
  const triangles = Array.from({ length: rock.count }, (_, i) => i);
  for (let i = 0; i < 710; i++) {
    const x = r(-29, 24),
      z = r(25, 51),
      y = elevation(x, z);
    const clear = x > -13.9 && x < 7.9 && z < 32;
    if (Math.abs(x + 4.5) < 1.91 && z < 34) continue;
    const scale = clear
      ? r(0.018, 0.12)
      : (0.06 + rand() ** 3 * 1.32) * (0.85 + 0.3 * sin(x * 0.9 + z * 0.44));
    const col = pick([iron, cement, 0x89654e, 0x77594a, 0xa26f41, 0xb88f61]);
    if (i % 4 === 0)
      box(
        x,
        y,
        z,
        2 * scale,
        0.56 * scale,
        scale,
        col,
        r(-0.49, 0.49),
        r(0, PI),
        r(-0.27, 0.27),
      );
    else {
      const pts = [];
      for (let j = 0; j < rock.count; j++) {
        const a = V().fromBufferAttribute(rock, j);
        pts.push(
          V(
            x + scale * (a.x + 0.46 * a.z),
            y + scale * (0.76 * a.y - 0.29 * a.x),
            z + scale * a.z,
          ),
        );
      }
      out.add(pts, triangles, col);
      ctx.beginPath();
      ctx.ellipse(
        x - 0.18 * scale,
        z - 0.61 * scale,
        scale * 0.87,
        scale * 1.4,
        -0.26,
        0,
        PI * 2,
      );
      ctx.fill();
    }
    if (i % 9 === 0 && !clear) {
      for (let j = 0; j < 8; j++) {
        const start = V(x + 0.36, y - 0.13, z),
          end = V(x + r(0.22, 1.23), y + r(0.32, 0.96), z + r(-0.37, 0.4));
        strut(start, end, 0.025, pick([iron, cement, ochre]));
      }
    }
    if (!clear && scale > 0.9 && i % 2 === 0) {
      const a = V(x, y, z),
        b = V(x + r(-1.46, 1.46), y + 1.57, z + 0.39);
      strut(a, b, 0.073, rust);
      strut(b, b.clone().add(V(0.48, 0.15, 0.13)), 0.068, iron);
    }
  }
  return out.mesh();
}

function basinRuins({ local, box, strut, wire, tower, deck, r, pick }) {
  // A gap in the skyline above the broken span leaves the water tower in relief.
  for (const [x, z, width, floors, lean, yaw] of [
    [-41, -20, 8, 10, 0.14, 0.36],
    [-32, -35, 9, 7, -0.31, -0.52],
    [-23, -29, 7, 11, 0.24, 0.34],
    [-16, -49, 8, 8, -0.06, -0.43],
    [-9, -42, 6, 12, -0.33, 0.47],
    [-2, -54, 8, 7, 0.13, 0.19],
    [9, -58, 7, 5, 0.37, -0.43],
    [17, -50, 7, 8, -0.2, 0.38],
    [21, -41, 6, 10, 0.18, -0.48],
    [27, -38, 9, 6, 0.47, 0.31],
    [32, -28, 7, 12, -0.17, 0.33],
    [38, -13, 9, 8, 0.25, -0.22],
  ])
    tower(x, z, width, floors, lean, PI + yaw);

  deck(17, 4.62, -19, 18, -0.54, 0.1, [-7, 1, 8]);
  deck(4.94, 1.11, -25.47, 7.7, -0.54, 0.58, []);
  deck(-9, 3.8, -31.7, 18, -0.37, -0.09, [-7, -1, 6]);
  wire(V(9.5, 4.13, -22.8), V(12.3, 0, -19), 1.65, 0.059);

  // Riveted cistern with a split shell, an exposed roof truss and a service
  // ladder. All of the fittings follow the same subsiding foundation.
  local(2.25, -1.1, -22, -0.04, -0.32, -0.15, () => {
    const rim = (a, y, radius) => V(radius * cos(a), y, radius * sin(a));
    const step = PI / 14;
    for (let i = 0; i < 28; i++) {
      const a = i * step,
        b = a + step;
      for (const y of [7.6, 8.31, 10.63])
        strut(rim(a, y, 1.68), rim(b, y, 1.68), 0.14, iron);
      if (i % 4 === 0) {
        strut(rim(a, 7.6, 1.62), rim(a, 10.7, 1.62), 0.115, coal);
        strut(rim(a, 10.65, 1.62), V(0, 11.37, 0), 0.085, iron);
      }
      if (i >= 3 && i <= 5) continue;
      const top = i === 6 ? 9.92 : r(10.56, 10.72);
      local(0, 0, 0, 0, PI / 2 - a - step / 2, 0, () => {
        box(
          0,
          (top + 7.6) / 2,
          1.58,
          0.366,
          top - 7.6,
          0.08,
          pick([rust, 0x7a402e, 0xa95b37]),
        );
        box(0, 8.86, 1.63, 0.37, 0.36, 0.04, i % 5 ? bone : cement);
      });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + PI / 4;
      const leg = (y, angle = a) => rim(angle, y, 2.28 - y * 0.11);
      strut(leg(-1), leg(7.66), 0.29, iron);
      for (const y of [1, 4.3]) {
        strut(leg(y), leg(y, a + PI / 2), 0.18, iron);
        strut(leg(y), leg(y + 3.3, a + PI / 2), 0.102, rust);
        strut(leg(y, a + PI / 2), leg(y + 3.3), 0.092, coal);
      }
    }
    for (const x of [-1.56, -1.13]) box(x, 6.4, 1.3, 0.06, 8.8, 0.06, iron);
    for (let i = 0; i < 23; i++)
      box(-1.34, 2.45 + i * 0.37, 1.3, 0.48, 0.047, 0.064, slate);
    box(0, 11.46, 0, 0.12, 2.24, 0.12, coal);
    box(0, 12.09, 0, 1.62, 0.08, 0.1, iron, 0.23);
    wire(V(-1.6, 10.64, 0), V(-15, 0, 1), 3.4, 0.057);
    wire(V(-1.57, 8.28, 0), V(-15, 0, 1), 3.09, 0.034);
    wire(V(1.57, 8.28, 0), V(2.7, 0, 1), 1.4, 0.042);
  });

  // Close to the glass, a buried pipeline and shards of concrete give much
  // faster parallax than the bridge. The low centre stays open to the dunes.
  for (const side of [-1, 1]) {
    local(2.2 + side * 5.7, 0.6, -9, 0, side * 0.31, side * 0.23, () => {
      for (let j = 0; j < 14; j++) {
        const a = (j * PI) / 7;
        if (j === 3 || j === 4) continue;
        box(0, cos(a) * 0.56, sin(a) * 0.56, 5.4, 0.084, 0.26, rust, 0, 0, a);
        for (const x of [-2.68, 0.48, 2.68])
          box(x, cos(a) * 0.62, sin(a) * 0.62, 0.14, 0.12, 0.29, iron, 0, 0, a);
      }
    });
  }
  for (let i = 0; i < 275; i++) {
    const z = -5.1 - r(0, 1) ** 1.45 * 23,
      x = 2.2 + r(-1, 1) * (5 - z * 0.67);
    const y = basinHeight(x, z);
    const size = 0.05 + r(0, 1) ** 4 * Math.min(1.5, (-z - 4) * 0.15);
    box(
      x,
      y,
      z,
      size * 1.4,
      size * 0.68,
      size,
      pick([cement, 0x967453, iron, 0xb78050]),
      r(-0.77, 0.77),
      r(0, PI),
      r(-0.48, 0.48),
    );
    if (i % 12 === 0) {
      const tip = V(x + r(-0.42, 0.42), y + size + 0.46, z + 0.17);
      strut(V(x, y - 0.28, z), tip, 0.046, rust);
      strut(tip, tip.clone().add(V(0.23, 0.09, 0.07)), 0.038, iron);
    }
  }
}

function particles(uniforms, rand, basin = false) {
  const points = new Float32Array(3 * 1050);
  for (let i = 0; i < points.length; i++) points[i] = rand();
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(points, 3));
  const cloud = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      defines: basin ? { BASIN: 1 } : {},
      vertexShader: `uniform float time; uniform vec3 sun; varying float amount;
      void main(){
        float phase = position.z*291.+position.y*13.;
        float t = time*(.55+position.y*1.25);
        #ifdef BASIN
          vec3 p = vec3(-13.+30.*fract(position.x+t*.05),.32+position.y*position.y*7.8,-5.2-position.z*16.);
        #else
          vec3 p = vec3(-24.+42.*fract(position.x+t*.038),.13+position.y*position.y*7.8,24.+position.z*20.);
        #endif
        p.y += .33*sin(t+phase);
        p.z += .53*cos(t*.54+phase);
        vec4 v = viewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*v;
        gl_PointSize = clamp((14.+11.*sin(phase))/max(1.,-v.z),1.,7.);
        amount = (.055+.56*pow(max(0.,dot(sun,normalize(p-cameraPosition))),8.))
          *smoothstep(.45,2.,-v.z)*(.66+.34*sin(phase+t*3.));
        #ifdef BASIN
          amount *= 3.1*(1.-smoothstep(6.,23.,-v.z));
        #endif
      }`,
      fragmentShader: `varying float amount;
      void main(){vec2 d=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.61,.2,amount*(1.-smoothstep(.01,.25,dot(d,d))));
      }`,
    }),
  );
  cloud.frustumCulled = false;
  return cloud;
}

export function wastes({ s }) {
  let seed = 31677;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain = new T.DataTexture(
    Uint8Array.from({ length: 256 * 256 }, () => rand() * 256),
    256,
    256,
    T.RedFormat,
  );
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = grain.needsUpdate = true;
  const uniforms = {
    time: { value: 0 },
    grain: { value: grain },
    sun: { value: sun },
    gateOpen: { value: false },
  };
  function landscape(basin) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = basin ? 1024 : 1536;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(canvas.width / 60, ((basin ? -1 : 1) * canvas.height) / 60);
    ctx.translate(30, basin ? 4 : -23);
    ctx.fillStyle = "#575757";
    const imprint = new T.CanvasTexture(canvas);
    imprint.flipY = false;
    const materials = { ...uniforms, imprint: { value: imprint } };
    const group = new T.Group();
    group.name = basin ? "Window basin" : "Wastes";
    group.add(
      ground(materials, basin),
      ruins(materials, rand, ctx, basin),
      particles(materials, rand, basin),
    );
    return group;
  }
  // Generate the exit first to preserve its seeded skyline, debris and dust.
  const exterior = landscape(false);
  exterior.visible = false;
  s.add(exterior, landscape(true), sky(uniforms));
  return (time, openness) => {
    exterior.visible = uniforms.gateOpen.value = openness > 0;
    uniforms.time.value = time;
  };
}
