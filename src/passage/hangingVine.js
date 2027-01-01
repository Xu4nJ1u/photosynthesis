import * as T from "three";

const { sin, cos, PI } = Math;
const ease = (t) => T.MathUtils.smoothstep(t, 0, 1);
const point = (...p) => new T.Vector3(...p);

// Re-sample both sides of the actual drawn rim at equal distances along X.
// A shallow fold down the midrib and a twist keep the profile legible in 3D.
function bladeGeometry(rim, project, tipZ) {
  const split = rim.findIndex(([x]) => x === -52);
  const sides = [rim.slice(0, split + 1), rim.slice(split).reverse()];
  function border(points, x) {
    const j = points.findIndex((p) => p[0] <= x);
    if (j <= 0) return 0;
    const a = points[j - 1],
      b = points[j];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  const pos = [],
    uv = [],
    idx = [];
  const base = point(...project(656, 531, tipZ - 0.225));
  const rows = 48,
    cols = 10;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      x = -52 * t;
    const [a, b] = sides.map((edge) => border(edge, x));
    for (let j = 0; j <= cols; j++) {
      const u = j / cols,
        v = 2 * u - 1;
      const depth =
        tipZ -
        0.225 * (1 - t) +
        sin(PI * t) *
          (0.038 - 0.027 * Math.abs(v) + 0.048 * v * (1.45 - 1.95 * t));
      const y = a + (b - a) * (u - 0.055 * sin(PI * u));
      const p = point(...project(656 + x, 531 + y, depth)).sub(base);
      pos.push(p.x, p.y, p.z);
      uv.push(u, t);
      const n = i * (cols + 1) + j;
      if (i && j)
        idx.push(n - cols - 2, n - 1, n, n - cols - 2, n, n - cols - 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const tip = point().fromBufferAttribute(
    geo.attributes.position,
    rows * (cols + 1) + cols / 2,
  );
  return { geo, base, tip };
}
function foliage() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d");
  const shade = g.createLinearGradient(0, 0, 256, 0);
  ["#bdd758", "#88b238", "#689632", "#426e24", "#67932c", "#a8c849"].forEach(
    (col, i) => shade.addColorStop([0, 0.18, 0.49, 0.51, 0.82, 1][i], col),
  );
  g.fillStyle = shade;
  g.fillRect(0, 0, 256, 512);
  let seed = 6845;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = i % 2 ? "#c8e77a24" : "#24351a22";
    g.fillRect(rand() * 256, rand() * 512, 1 + rand() * 2, 1 + rand() * 3);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const y = 500 - i * 51 + side * 9;
      g.beginPath();
      g.moveTo(128, y);
      g.quadraticCurveTo(128 + side * 62, y - 23, 128 + side * 126, y - 85);
      g.strokeStyle = "#e6ee96a3";
      g.lineWidth = 2.1;
      g.stroke();
      for (let j = 0; j < 5; j++) {
        const x = 128 + side * (20 + 18 * j),
          h = y - 8 - 8 * j - j * j;
        g.beginPath();
        g.moveTo(x, h);
        g.quadraticCurveTo(x + side * 11, h - 12, x + side * 14, h - 33);
        g.strokeStyle = "#d7f68465";
        g.lineWidth = 1;
        g.stroke();
      }
    }
  g.fillStyle = "#e7ed92";
  g.beginPath();
  g.moveTo(124, 512);
  g.lineTo(128, 0);
  g.lineTo(132, 512);
  g.fill();
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0x617237,
    roughness: 0.64,
    side: T.DoubleSide,
  });
}

export function hangingVine(scene, art, project, impact) {
  const { dewRim, dewFlex, dropPeriod, reduced } = art;
  const { geo, base, tip } = bladeGeometry(dewRim, project, impact[2]);
  const group = new T.Group();
  group.name = "Dew vine";
  scene.add(group);
  const leafMat = foliage();
  const stemMat = new T.MeshStandardMaterial({
    color: 0x687e32,
    roughness: 0.86,
    emissive: 0x141d04,
  });
  function stem(pts, radius) {
    const curve = new T.CatmullRomCurve3(pts);
    const tube = new T.TubeGeometry(
      curve,
      Math.max(6, pts.length * 5),
      radius,
      7,
      false,
    );
    group.add(new T.Mesh(tube, stemMat));
    return curve;
  }
  // Follow the overhead cross member down instead of bridging horizontally
  // from the back wall. Each side shoot starts on the actual spline.
  const trunk = stem(
    [
      point(-0.11, 7.76, -0.22),
      point(-0.28, 6.71, -0.32),
      point(-0.16, 5.47, -0.48),
      point(-0.31, 4.53, -0.44),
      point(-0.24, 3.68, -0.35),
      point(-0.27, 3.03, -0.31),
      point(-0.29, 2.65, -0.36),
      point(-0.4, 2.35, -0.34),
      point(-0.41, 2.15, -0.32),
      base,
    ],
    0.013,
  );
  // Neighbours share the rest mesh, not the droplet's loading deformation.
  const main = new T.Mesh(geo.clone(), leafMat);
  main.position.copy(base);
  group.add(main);
  const leaves = [];
  function branch(t, size, angle, depth, reach) {
    const start = trunk.getPoint(t);
    const dir = point(
      -cos(angle),
      -0.44 + sin(angle) * 0.24,
      depth,
    ).normalize();
    const end = start.clone().addScaledVector(dir, reach);
    stem(
      [
        start,
        start
          .clone()
          .lerp(end, 0.5)
          .add(point(0, 0.022, 0)),
        end,
      ],
      0.0065,
    );
    const m = new T.Mesh(geo, leafMat);
    m.position.copy(end);
    m.scale.setScalar(size);
    m.rotation.order = "YXZ";
    m.rotation.y = angle;
    m.rotation.x = 0.1 * sin(27 * t);
    group.add(m);
    leaves.push({ m, angle, t });
  }
  for (let i = 0; i < 15; i++)
    branch(
      0.06 + i * 0.042,
      0.38 + 0.23 * cos(i * 2.3),
      i % 2 ? 2.85 + 0.32 * sin(i) : 0.34 * cos(i),
      sin(2.5 * i),
      0.061,
    );
  branch(0.69, 0.46, 0.39, 0.15, 0.081);
  branch(0.756, 0.54, 2.36, -0.26, 0.064);
  branch(0.82, 0.67, 0.05, 1.6, 0.219);
  branch(0.91, 0.55, 2.85, 0.15, 0.08);

  // The upper pole of the drop stays on the mesh tip throughout loading.
  // Stretch the neck only, leaving the lower bulb rounded and translucent.
  const globe = new T.SphereGeometry(1, 24, 20);
  const original = globe.attributes.position.array.slice();
  const droplet = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 normalV,eyeV;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);normalV=normalMatrix*normal;eyeV=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 normalV,eyeV;
      void main(){
        vec3 n=normalize(normalV),v=normalize(eyeV);
        float rim=pow(1.-max(0.,dot(n,v)),2.2);
        float glint=pow(max(0.,dot(n,normalize(v+normalize(vec3(-.74,.86,.23))))),125.);
        float caustic=pow(max(0.,dot(n,normalize(vec3(.26,-.74,.62)))),12.);
        vec3 col=mix(vec3(.014,.045,.043),vec3(.63,.85,.89),rim)+vec3(1.,.96,.79)*(2.*glint+.63*caustic);
        gl_FragColor=vec4(col,clamp(.27+.65*rim+glint+caustic,0.,1.));
      }`,
  });
  const drop = new T.Mesh(globe, droplet);
  group.add(drop);
  const crest = new T.Mesh(
    new T.RingGeometry(0.986, 1, 64),
    new T.MeshBasicMaterial({
      color: 0xdef4f5,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  crest.rotation.x = -PI / 2;
  group.add(crest);
  const source = base.clone().add(tip);
  crest.position.set(source.x, 0.016, source.z);
  const unit = (base.y - source.y) / 38;
  const bent = main.geometry.attributes.position;
  const flat = bent.array.slice();
  let lastNeck = -1;
  return (time) => {
    const still = reduced(),
      age = still ? 3.65 : time % dropPeriod;
    const flight = Math.max(0, age - 4.12),
      load = dewFlex(age) * unit;
    for (let i = 0; i < bent.count; i++)
      bent.setY(i, flat[3 * i + 1] - load * geo.attributes.uv.getY(i) ** 1.65);
    bent.needsUpdate = true;
    main.geometry.computeVertexNormals();
    for (const { m, t, angle } of leaves) {
      const gust = still
        ? 0
        : sin((time * 2 * PI) / 5.6 - t * 6) + 0.23 * sin(3.4 * time + t * 8);
      m.rotation.z = 0.156 * gust;
      m.rotation.y = angle + 0.11 * gust;
    }
    const radius = unit * (1.15 + 4.25 * Math.sqrt(ease(age / 4.12)));
    const neck = ease((age - 3.52) / 0.6) * (1 - ease(flight / 0.09));
    if (neck !== lastNeck) {
      lastNeck = neck;
      const a = globe.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const y = original[3 * i + 1],
          f = neck * Math.max(0, y) ** 2;
        a.setXYZ(
          i,
          original[3 * i] * (1 - 0.67 * f),
          y + 1.08 * f,
          original[3 * i + 2] * (1 - 0.67 * f),
        );
      }
      a.needsUpdate = true;
      globe.computeVertexNormals();
    }
    const launch = source.y - 4.5 * unit - radius * 2.08;
    const progress = flight / (dropPeriod - 4.12);
    drop.position.copy(source);
    drop.position.y =
      flight > 0
        ? T.MathUtils.lerp(launch, 0.014, progress * progress)
        : source.y - load - radius * (1 + 1.08 * neck);
    drop.scale.setScalar(radius);
    crest.visible = age < 2;
    crest.scale.setScalar(0.025 + age * 0.62);
    crest.material.opacity = 0.46 * Math.max(0, 1 - age / 2);
  };
}
