import { seedling } from "./seedling.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const X = 2.35,
  Y = 2.65,
  Z = 22.35;
const W = 4,
  H = 4.65,
  R = 0.44;
const { sin, cos, PI, min, max, hypot } = Math;
const sides = [-1, 1];
const iron = 0x394d4c,
  joint = 0x172527,
  black = 0x091518,
  steel = 0x83958c;
const bone = 0xeee0bc,
  brass = 0xd49b50,
  rust = 0xac5627,
  mint = 0x99ffe0;

// One tile shared by the silvering, dust, chipped enamel and brushed metal.
function grainMap() {
  const n = 256,
    bytes = new Uint8Array(n * n);
  let seed = 3571;
  for (let i = 0; i < bytes.length; i++) {
    seed = (seed * 16807) % 2147483647;
    bytes[i] = seed >>> 23;
  }
  const tex = new T.DataTexture(bytes, n, n, T.RedFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// A warm strip above the mirror and cool reflected floor light. Keep the
// lighting local to these parts so the room's static shadow pass stays intact.
function enamel(grain) {
  return new T.ShaderMaterial({
    uniforms: { grain: { value: grain } },
    vertexShader: `
      attribute vec4 finish;
      varying vec4 coat;
      varying vec3 p, n, eye;
      void main(){
        p=position; coat=finish;
        n=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(position,1.);
        eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform sampler2D grain;
      varying vec4 coat;
      varying vec3 p, n, eye;
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        vec2 uv=p.xy+p.z*vec2(.58,.76);
        float mottling=texture2D(grain,uv*.16).r;
        float fine=texture2D(grain,uv*1.18).r;
        float drips=texture2D(grain,uv*vec2(.75,.038)).r;
        float pits=smoothstep(.69,.81,mottling*.51+fine*.32+drips*.17);
        vec3 albedo=mix(coat.rgb,vec3(.095,.057,.029),pits*.86);
        vec3 L=normalize(vec3(-.53,.87,.72));
        float key=max(0.,dot(N,L));
        float rim=pow(1.-max(0.,dot(N,V)),3.);
        float spec=pow(max(0.,dot(N,normalize(L+V))),38.);
        vec3 light=vec3(.12,.17,.18)+vec3(.59,.47,.3)*key;
        light+=vec3(.15,.25,.25)*max(0.,dot(N,vec3(.83,.38,.3)));
        vec3 c=albedo*light*(.70+.3*drips+.15*fine);
        c+=(spec*vec3(.62,.44,.21)+rim*vec3(.1,.16,.16))*(1.-pits);
        c=mix(c,coat.rgb*coat.a,step(.01,coat.a));
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

// Merge each rigid assembly, including the inlaid luminous filaments, into one draw.
function assembly(parent, material, x = 0, y = 0, z = 0) {
  const parts = [];
  function add(g, c, x, y, z, glow = 0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    const color = new T.Color(c),
      data = new Float32Array(g.attributes.position.count * 4);
    for (let i = 0; i < data.length; i += 4) {
      color.toArray(data, i);
      data[i + 3] = glow;
    }
    g.setAttribute("finish", new T.BufferAttribute(data, 4));
    parts.push(g);
  }
  function box(c, x, y, z, w, h, d, r = 0, glow = 0, tilt = 0) {
    const g = r
      ? new RoundedBoxGeometry(w, h, d, r > 0.09 ? 3 : 1, r)
      : new T.BoxGeometry(w, h, d);
    add(g.rotateZ(tilt), c, x, y, z, glow);
  }
  function disk(c, x, y, z, radius, depth, glow = 0, facets = 24) {
    add(
      new T.CylinderGeometry(radius, radius, depth, facets).rotateX(PI / 2),
      c,
      x,
      y,
      z,
      glow,
    );
  }
  function wire(c, r, points, glow = 0) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(
      new T.TubeGeometry(path, max(10, points.length - 1), r, 6),
      c,
      0,
      0,
      0,
      glow,
    );
  }
  function mount() {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    parts.length = 0;
    return mesh;
  }
  return { add, box, disk, wire, mount };
}

function outline(margin) {
  const w = W / 2 + margin,
    h = H / 2 + margin,
    r = R + margin;
  const path = new T.Shape();
  path.moveTo(w, h - r);
  path.absarc(w - r, h - r, r, 0, PI / 2);
  path.absarc(-w + r, h - r, r, PI / 2, PI);
  path.absarc(-w + r, -h + r, r, PI, 1.5 * PI);
  path.absarc(w - r, -h + r, r, 1.5 * PI, 2 * PI);
  path.closePath();
  return path;
}

function surround(parent, mat) {
  const { add, box, disk, wire, mount } = assembly(parent, mat);
  function bezel(c, inset, outset, back, depth, bevel) {
    const rim = outline(outset);
    rim.holes.push(outline(inset));
    add(
      new T.ExtrudeGeometry(rim, {
        depth,
        curveSegments: 7,
        bevelSegments: 2,
        bevelSize: bevel,
        bevelThickness: bevel,
      }),
      c,
      0,
      0,
      back,
    );
  }
  bezel(joint, 0.06, 0.285, -0.52, 0.53, 0.025);
  bezel(iron, 0.057, 0.246, -0.02, 0.136, 0.027);
  bezel(brass, 0.047, 0.078, 0.106, 0.034, 0.007);
  bezel(black, 0.002, 0.041, -0.03, 0.068, 0.005);
  bezel(steel, 0.214, 0.231, 0.116, 0.018, 0.005);
  for (const f of sides) {
    const x = f * 2.15;
    // Hinge dogs and two braided feeds to the side lamps.
    for (const k of sides) {
      box(joint, x, k * 1.42, 0.15, 0.32, 0.5, 0.16, 0.052);
      box(k === 1 ? bone : rust, x, k * 1.42, 0.228, 0.305, 0.31, 0.091, 0.033);
      disk(black, x, k * 1.42, 0.279, 0.11, 0.036);
      disk(brass, x, k * 1.42, 0.304, 0.075, 0.037, 0, 6);
      box(joint, x, k * 1.42, 0.325, 0.093, 0.018, 0.012, 0, 0, f * k * 0.64);
      for (let i = 0; i < 2; i++) {
        const dx = f * (0.14 + 0.064 * i);
        wire(i ? rust : black, 0.025, [
          [x, k * 1.4, 0.16],
          [x + dx, k * 1.24, 0.17],
          [x + dx * 1.23, k * 0.71, 0.09],
          [x, k * 0.38, 0.147],
        ]);
      }
      for (let i = 0; i < 4; i++) {
        disk(joint, x, k * (0.68 + i * 0.35), 0.152, 0.038, 0.027, 0, 8);
        disk(steel, x, k * (0.68 + i * 0.35), 0.17, 0.024, 0.018, 0, 6);
        box(
          black,
          f * (0.98 + i * 0.077),
          k * 2.473,
          0.154,
          0.044,
          0.103,
          0.021,
          0,
          0,
          -0.34,
        );
      }
      for (let i = 0; i < 5; i++) {
        const a = ((i + 0.5) * PI) / 10;
        disk(
          brass,
          f * (1.56 + 0.59 * cos(a)),
          k * (1.885 + 0.59 * sin(a)),
          0.16,
          0.029,
          0.022,
          0,
          6,
        );
      }
    }
    box(joint, x, 0, 0.162, 0.29, 1.11, 0.16, 0.07);
    box(brass, x, 0, 0.234, 0.177, 0.95, 0.075, 0.037);
    box(black, x, 0, 0.269, 0.139, 0.89, 0.046, 0.022);
    box(0xffdb8a, x, 0, 0.291, 0.077, 0.79, 0.045, 0.02, 1.72);
    for (const y of [-0.35, -0.29, 0.29, 0.35])
      box(iron, x, y, 0.316, 0.17, 0.022, 0.03);
    for (let i = 0; i < 27; i++) {
      box(
        i % 5 ? steel : brass,
        f * (2.096 + (i % 5 ? 0 : 0.02)),
        0.57 + 0.022 * i,
        0.15,
        i % 5 ? 0.034 : 0.074,
        0.008,
        0.012,
      );
    }
    box(joint, f * 1.36, -2.46, -0.04, 0.48, 0.37, 0.63, 0.043);
  }
  box(iron, 0, 2.472, 0.12, 1.64, 0.31, 0.37, 0.07);
  box(black, 0, 2.45, 0.305, 1.46, 0.176, 0.07, 0.03);
  for (let i = 0; i < 8; i++)
    box(
      0xffe3ab,
      (i - 3.5) * 0.165,
      2.45,
      0.34,
      0.145,
      0.068,
      0.041,
      0.017,
      2.3,
    );
  box(joint, 0, -2.46, 0.15, 0.92, 0.19, 0.15, 0.034);
  for (let i = -2; i <= 2; i++)
    disk(i ? brass : mint, i * 0.142, -2.46, 0.234, 0.034, 0.038, i ? 0 : 1.2);
  mount();
}

// Red stores the greatest coverage of any pass over each texel. No readback
// or over-counting when the pointer stalls or retraces an earlier stroke.
function dustMask() {
  const scale = 80,
    w = W * scale,
    h = H * scale,
    pixels = new Uint8Array(w * h);
  const corner = R * scale;
  const texture = new T.DataTexture(pixels, w, h, T.RedFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  let last = null,
    sum = 0;
  const area = (W * H - (4 - PI) * R * R) * (w / W) ** 2;
  function draw(u, v) {
    const x = u * w,
      y = v * h,
      r = 35;
    const [a, b] = last || [x, y],
      dx = x - a,
      dy = y - b;
    const length2 = dx * dx + dy * dy || 1;
    const x0 = max(0, Math.floor(min(a, x) - r)),
      x1 = min(w, max(a, x) + r);
    const y0 = max(0, Math.floor(min(b, y) - r)),
      y1 = min(h, max(b, y) + r);
    for (let j = y0; j < y1; j++) {
      const cy = max(0, Math.abs(j + 0.5 - h / 2) - h / 2 + corner);
      for (let i = x0; i < x1; i++) {
        const k = j * w + i;
        if (pixels[k] === 255) continue;
        const cx = max(0, Math.abs(i + 0.5 - w / 2) - w / 2 + corner);
        if (cx * cx + cy * cy > corner ** 2) continue;
        const px = i + 0.5 - a,
          py = j + 0.5 - b;
        const t = T.MathUtils.clamp((px * dx + py * dy) / length2, 0, 1);
        const d = Math.sqrt((px - t * dx) ** 2 + (py - t * dy) ** 2);
        const mark = Math.round(
          255 * (1 - T.MathUtils.smoothstep(d, r * 0.72, r)),
        );
        if (mark > pixels[k]) {
          sum += mark - pixels[k];
          pixels[k] = mark;
        }
      }
    }
    last = [x, y];
    texture.needsUpdate = true;
    return min(1, sum / (255 * area));
  }
  return {
    texture,
    draw,
    lift() {
      last = null;
    },
  };
}

function silver(grain, mask, image) {
  return new T.ShaderMaterial({
    uniforms: {
      grain: { value: grain },
      swept: { value: mask },
      image: { value: image },
      clearWave: { value: 0 },
      strength: { value: 0 },
      size: { value: new T.Vector2(W, H) },
    },
    vertexShader:
      "uniform vec2 size; varying vec2 st; void main(){ st=position.xy/size+.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `
      uniform sampler2D grain, swept, image;
      uniform float clearWave, strength;
      varying vec2 st;
      float noise(vec2 p){return texture2D(grain,p).r;}
      void main(){
        vec2 p=st-.5;
        float haze=noise(st*.025)*.5+noise(st*.081)*.32+noise(st*.28)*.18;
        float drip=noise(st*vec2(.51,.025)+haze*.004);
        float fleck=noise(st*2.37);
        float dirt=haze*.63+drip*.21+fleck*.16;
        vec2 border=abs(p)*vec2(4.,4.65)-vec2(1.56,1.885);
        float dist=.44-length(max(border,0.))-min(max(border.x,border.y),0.);
        float edge=1.-smoothstep(.0,.29,dist);
        float mark=texture2D(swept,st+(vec2(drip,fleck)-.5)*.008).r;
        float dissolve=.075+(.8-st.y*.59)*.59+dirt*.31;
        float dust=(1.-mark)*(1.-smoothstep(dissolve-.14,dissolve+.12,clearWave));
        vec3 tarnish=mix(vec3(.075,.083,.079),vec3(.41,.307,.177),smoothstep(.17,.86,dirt));
        tarnish*=.53+.6*st.y+.13*sin(11.*st.x-4.*st.y+haze);
        tarnish+=vec3(.17,.12,.049)*smoothstep(.84,.97,fleck);
        vec3 base=mix(vec3(.03,.06,.06),texture2D(image,vec2(1.-st.x,st.y)).rgb,strength);
        base=base*vec3(.84,.91,.9)+vec3(.005,.011,.01);
        vec3 col=mix(base,tarnish,dust*(.76+.21*dirt));
        col=mix(col,tarnish*.63,edge*(.12+.67*smoothstep(.41,.81,dirt)));
        float lamp=exp(-abs(p.x)*3.-abs(.5-p.y)*13.)+.36*exp(-abs(p.y)*6.-abs(.5-abs(p.x))*24.);
        col+=vec3(1.,.71,.38)*lamp*(.075+dust*.27);
        gl_FragColor=vec4(col,1.);
      }`,
  });
}

export function lookingGlass({ s, cam, renderer, shape, actor }) {
  const mount = new T.Group();
  mount.position.set(X, Y, Z);
  mount.rotation.y = PI;
  s.add(mount);
  const grain = grainMap(),
    mat = enamel(grain);
  surround(mount, mat);
  const robot = actor || seedling(s, shape);
  if (actor) s.add(actor.root);
  const mask = dustMask();
  const target = new T.WebGLRenderTarget(800, 930, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
  });
  const material = silver(grain, mask.texture, target.texture);
  const pane = new T.Mesh(new T.ShapeGeometry(outline(0), 12), material);
  mount.add(pane);
  const { strength, clearWave } = material.uniforms;
  const mirrorCam = new T.PerspectiveCamera();
  const frustum = new T.Frustum(),
    projection = new T.Matrix4();
  const bounds = new T.Box3(
    new T.Vector3(X - W / 2, Y - H / 2, Z),
    new T.Vector3(X + W / 2, Y + H / 2, Z),
  );
  const eye = new T.Vector3();
  let time = 0,
    walk = 0,
    progress = 0,
    start = null,
    initial = 0;

  // The aperture itself is the virtual camera's near plane. Its off-axis
  // frustum covers exactly the silvered rectangle, independent of screen FOV.
  pane.onBeforeRender = (gl, scene, camera) => {
    if (camera !== cam || scene !== s) return;
    eye.setFromMatrixPosition(camera.matrixWorld);
    const d = Z - eye.z,
      x = X - eye.x,
      y = Y - eye.y;
    const distance = hypot(d, x, y);
    strength.value = 1 - T.MathUtils.smoothstep(distance, 8, 12);
    if (d < 0.06 || !strength.value) return;
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    if (!frustum.intersectsBox(bounds)) return;
    mirrorCam.position.set(eye.x, eye.y, Z + d);
    mirrorCam.near = d;
    mirrorCam.far = camera.far;
    mirrorCam.projectionMatrix.makePerspective(
      x - W / 2,
      x + W / 2,
      y + H / 2,
      y - H / 2,
      d,
      camera.far,
    );
    mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
    if (!actor) robot.pose(camera, time, walk);
    const previous = gl.getRenderTarget(),
      xr = gl.xr.enabled,
      shadows = gl.shadowMap.autoUpdate;
    try {
      mount.visible = false;
      robot.root.visible = true;
      gl.xr.enabled = gl.shadowMap.autoUpdate = false;
      gl.setRenderTarget(target);
      gl.state.buffers.depth.setMask(true);
      if (!gl.autoClear) gl.clear();
      gl.render(s, mirrorCam);
    } finally {
      robot.root.visible = false;
      mount.visible = true;
      gl.xr.enabled = xr;
      gl.shadowMap.autoUpdate = shadows;
      gl.setRenderTarget(previous);
    }
  };

  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  function wipe(ndcX, ndcY) {
    cam.updateWorldMatrix(true, false);
    pane.updateWorldMatrix(true, false);
    ray.setFromCamera(pointer.set(ndcX, ndcY), cam);
    const [hit] = ray.intersectObject(pane, false);
    if (!hit) {
      mask.lift();
      return false;
    }
    if (start === null) {
      const p = pane.worldToLocal(hit.point);
      progress = mask.draw(p.x / W + 0.5, p.y / H + 0.5);
      if (progress >= 0.3) {
        start = time;
        initial = progress;
        mask.lift();
      }
    }
    return true;
  }
  function update(t, moving) {
    walk = T.MathUtils.damp(walk, moving ? 1 : 0, 10, max(0, t - time));
    time = t;
    if (start !== null && progress < 1) {
      clearWave.value = T.MathUtils.clamp((time - start) / 1.55, 0, 1);
      progress = T.MathUtils.lerp(
        initial,
        1,
        T.MathUtils.smoothstep(clearWave.value, 0.12, 1),
      );
    }
  }
  return {
    update,
    wipe,
    lift: mask.lift,
    get progress() {
      return progress;
    },
  };
}
