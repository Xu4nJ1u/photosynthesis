import * as T from "three";
let seed = 8373;
export const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const lut = Float32Array.from({ length: 65536 }, random);
const get = (x, y) => lut[(x & 255) + 256 * (y & 255)],
  lerp = (a, b, s) => a + (b - a) * s;
function n(x, y) {
  const a = Math.floor(x),
    b = Math.floor(y);
  let u = x - a,
    v = y - b;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return lerp(
    lerp(get(a, b), get(a + 1, b), u),
    lerp(get(a, b + 1), get(a + 1, b + 1), u),
    v,
  );
}
export function landscape(sx, sy) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  const g = c.createLinearGradient(0, 142, 0, 520);
  ["#448198", "#8fb4bd", "#ffe5bc", "#fff0cd"].forEach((v, i) =>
    g.addColorStop(i / 3, v),
  );
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4800; i++) {
    let x = random() * 1024,
      y = 200 + random() * 240;
    if (n(x / 145, y / 24) + 0.35 * n(x / 17, y / 6) < 0.81) continue;
    c.fillStyle = "rgba(255,249,227,.046)";
    c.beginPath();
    c.ellipse(x, y, random() * 38, random() * 2.1, 0.025, 0, Math.PI * 2);
    c.fill();
  }
  const light = c.createRadialGradient(sx, sy, 38, sx, sy, 284);
  light.addColorStop(0, "#fff4cd");
  light.addColorStop(0.32, "#ffdda58c");
  light.addColorStop(1, "#ffca7900");
  c.fillStyle = light;
  c.fillRect(0, 0, 1024, 900);
  c.fillStyle = "#fffff1";
  c.beginPath();
  c.arc(sx, sy, 41, 0, Math.PI * 2);
  c.fill();
  const colors = [
    "#bfaa91",
    "#aa9585",
    "#967e6c",
    "#706b5b",
    "#4f5550",
    "#344441",
    "#1b302e",
    "#132420",
  ];
  colors.forEach((color, k) => {
    let ridge = [];
    for (let i = 0; i < 2048; i++) {
      const x = i / 2;
      let y =
        485 +
        k * 35 -
        75 * Math.cos(0.015 * x + k * 2) * 0.5 -
        1.1 * Math.abs(x - 500) * 0.32;
      for (let a = 94; a > 0.4; a *= 0.53)
        y += (n((x / a) * 0.57, 27 * k + a) - 0.48) * a * 0.94;
      ridge.push(y);
      c.fillStyle = color;
      c.fillRect(x, y, 0.99, 600);
    }
    for (let x = 0; x < 1024; x += 0.27 + random() * (0.34 + k * 0.17)) {
      let h = (0.85 + k * k * 0.86) * (0.21 + random() ** 2),
        y = ridge[Math.floor(x * 2)] + 3;
      let w = h * (0.073 + random() * 0.13);
      c.fillStyle = color;
      c.fillRect(x, y - h, 0.55, h + 7);
      for (let i = 1; i < 12; i++) {
        let p = i / 12,
          yy = y - h + h * p;
        let dx = w * Math.pow(p, 0.7);
        c.beginPath();
        c.moveTo(x, yy - 0.22 * h);
        c.lineTo(x - dx * (0.51 + random() * 0.77), yy + h * 0.02);
        c.lineTo(x, yy - 0.012 * h);
        c.lineTo(x + dx * (0.46 + random() * 0.89), yy + h * 0.064);
        c.fill();
      }
    }
    let haze = c.createLinearGradient(0, 392 + k * 34, 0, 531 + k * 37);
    haze.addColorStop(0, "#ffedd500");
    haze.addColorStop(1, k < 4 ? "#ffe3bec5" : "#aecac877");
    c.fillStyle = haze;
    c.fillRect(0, 210, 1024, 790);
  });
  return canvas;
}
// Packed tileable height, weathering and pitting maps, in object space rather than screen space.
export function finish(mat) {
  const N = 512,
    data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (x + y * N) * 4;
      let s = 0,
        weight = 0;
      for (let f = 4; f <= 256; f *= 2) {
        let w = (4 / f) ** 0.55;
        s += n((x * f) / N, (y * f) / N) * w;
        weight += w;
      }
      data[i] = (255 * s) / weight;
      data[i + 1] = 255 * random();
      data[i + 2] = 255 * n(x * 0.25 + 11, y * 0.25 + 4);
      data[i + 3] = 255;
    }
  const tex = new T.DataTexture(data, N, N);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.patina = { value: tex };
    sh.vertexShader =
      "varying vec3 localP; varying vec3 localN;\n" +
      sh.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalP=position;localN=normal;",
      );
    sh.fragmentShader =
      "uniform sampler2D patina; varying vec3 localP;varying vec3 localN;\n" +
      sh.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 vec3 axis=abs(localN);vec2 st=axis.x>max(axis.z,axis.y)?localP.zy:(axis.y>axis.z?localP.xz:localP.xy);
 vec3 baseColor=diffuseColor.rgb;
 vec3 coat=texture2D(patina,st*.78).rgb;vec3 flakes=texture2D(patina,st*2.5).rgb;
 float rain=texture2D(patina,st*vec2(3.1,.20)).r;
 float paint=coat.r*.65+flakes.r*.21+rain*.14+(coat.g-.5)*.116;
 float chip=smoothstep(.542,.596,paint);float stain=smoothstep(.46,.64,paint);
 float organic=step(baseColor.b*1.35,baseColor.g)*step(baseColor.r*.89,baseColor.g);
 float floorPatch=1.-smoothstep(.03,.36,localP.y);
 float wet=floorPatch*smoothstep(.45,.53,coat.r+.16*(flakes.r-.5));
 float metal=(1.-organic)*(1.-floorPatch*.67);
 vec3 bare=mix(vec3(.035,.024,.014),vec3(.32,.095,.022),smoothstep(.54,.69,flakes.r+coat.g*.072));
 diffuseColor.rgb*=.23+.78*rain+.5*flakes.b+.27*coat.g;
 float scratch=texture2D(patina,st*vec2(.37,3.6)).g;
 float old=texture2D(patina,st*vec2(1.88,.56)+.65).r;
 diffuseColor.rgb+=metal*.064*smoothstep(.73,.96,scratch);
 bare=mix(bare,vec3(.296,.077,.007),smoothstep(.47,.65,old));
 diffuseColor.rgb=mix(diffuseColor.rgb,bare,metal*(stain*.55+chip*.41));
 diffuseColor.rgb*=1.-.39*wet;
 diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,.45,localP.y));
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=clamp(.71-.32*metal+stain*.29+.23*(coat.r-.5)-.52*wet,.095,.93);
 `,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          `#include <metalnessmap_fragment>
 metalnessFactor=metal*(.28+chip*.36);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 normal=normalize(normal+vec3(coat.b-.5,flakes.b-.5,coat.g-.5)*(.24+.52*chip)*(1.-wet*.82));
 `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
 vec3 viewer=normalize(cameraPosition-localP);vec3 reflected=reflect(-viewer,normalize(localN));
 vec3 windowDir=vec3(2.2,3.98,-4.)-localP;float delta=length(reflected*length(windowDir)-windowDir);
 float specWindow=1.-smoothstep(1.8,4.8,delta);float sheen=pow(1.-abs(dot(viewer,normalize(localN))),3.);
 totalEmissiveRadiance+=vec3(1.,.82,.55)*(specWindow*(.08+.62*wet+.13*metal)+sheen*.05*metal)*(.62+.58*coat.b);
 totalEmissiveRadiance+=diffuseColor.rgb*organic*(.13+smoothstep(-1.,4.,localP.y)*.3);
 `,
        );
  };
}
export function foliage() {
  const p = [],
    normal = [],
    uv = [];
  function point(i, j) {
    let y = i / 8,
      w = Math.sin(Math.PI * y) ** 0.71 * (0.31 - 0.11 * y);
    return [
      w * j + 0.042 * Math.sin(y * 3.5),
      y,
      0.19 * Math.sin(y * 3.6) -
        0.24 * y * y -
        0.045 * Math.abs(j) * Math.sin(y * 3),
    ];
  }
  for (let i = 0; i < 8; i++)
    for (let j = -1; j < 1; j++)
      for (let [a, b] of [
        [i, j],
        [i, j + 1],
        [i + 1, j + 1],
        [i, j],
        [i + 1, j + 1],
        [i + 1, j],
      ]) {
        p.push(...point(a, b));
        uv.push((b + 1) / 2, a / 8);
        normal.push(0.26 * b, 0.15 + a * 0.1, 1);
      }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  return g;
}
export function leafMaterial() {
  const p = document.createElement("canvas");
  p.width = 128;
  p.height = 256;
  let c = p.getContext("2d"),
    b = c.createImageData(128, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4,
        u = Math.abs(x - 64) / 64;
      let veins =
        Math.pow(0.5 + 0.5 * Math.cos((y + u * 31 + u * u * 3) * 0.36), 22) *
        (1 - u * 0.65);
      let v =
        95 +
        37 * (1 - u) +
        42 * (1 - y / 256) +
        52 * n(x / 6, y / 16) +
        27 * random() +
        36 * veins +
        (u < 0.027 ? 44 : 0);
      b.data[i] = v;
      b.data[i + 1] = v * 0.94;
      b.data[i + 2] = v * 0.78;
      b.data[i + 3] = 255;
    }
  c.putImageData(b, 0, 0);
  let tex = new T.CanvasTexture(p);
  const mat = new T.MeshStandardMaterial({
    map: tex,
    side: T.DoubleSide,
    roughness: 0.63,
    vertexColors: true,
  });
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
 vec3 leafPos=(vec4(-vViewPosition,1.)*viewMatrix).xyz+cameraPosition;
 vec3 leafLight=normalize(vec3(2.2,4.,-4.)-leafPos);
 float facing=pow(max(dot(leafLight,-normalize(cameraPosition-leafPos)),0.),5.);
 totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.18,1.,.51)*(.076+facing*(.21+1.23*smoothstep(.2,3.9,leafPos.y)));
 `,
    );
  };
  return mat;
}
