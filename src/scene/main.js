import { room } from "./room.js";
const $ = (id) => document.getElementById(id),
  ink = $("ink"),
  ctx = ink.getContext("2d"),
  body = document.body,
  pi = Math.PI,
  tau = 2 * pi,
  clamp = (x, l, h) => Math.min(h, Math.max(l, x));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let view,
  phase = "cover",
  clean = false,
  W,
  H,
  scale,
  stroke = [],
  drag = null,
  yaw = 0,
  pitch = 0,
  tx = 0,
  ty = 0,
  clock = 0,
  last = 0,
  since = 0,
  miss = 0,
  mask,
  trace = [],
  success = 0,
  dirty = true;
const message = {
  cover: "",
  observe: "记住窗外那束光的形状。",
  shut: "沿着余像，一笔连起光点。",
  done: "我看见了。",
};
function set(mode) {
  $("next").style.visibility = "";
  phase = mode;
  since = performance.now();
  drag = null;
  stroke = [];
  success = 0;
  dirty = true;
  body.className = mode + (clean ? " clean" : "");
  $("title").hidden = clean;
  $("look").hidden = clean || phase !== "cover";
  $("back").hidden = $("panel").hidden = phase === "cover" || clean;
  $("hide").hidden = mode === "shut";
  $("act").textContent =
    { observe: "闭眼", shut: "睁眼再看", done: "再试一次" }[mode] || "";
  $("note").textContent = message[phase];
  $("hide").title = clean ? "恢复界面 (H)" : "隐藏界面 (H)";
  $("hide").setAttribute("aria-label", $("hide").title);
}
function size() {
  W = innerWidth;
  H = innerHeight;
  scale = Math.min(W, H);
  let d = Math.min(devicePixelRatio, 2);
  ink.width = W * d;
  ink.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  view.resize();
  $("halo").style.setProperty("--disc", H * (W / H < 1 ? 0.042 : 0.054) + "px");
  tx = yaw = W / H < 1 ? -0.17 : 0;
  ty = pitch = 0.014;
  stroke = [];
  drag = null;
  dirty = true;
}
function observe() {
  clean = false;
  miss = 0;
  tx = -0.155;
  ty = 0.072;
  set("observe");
}
function next() {
  if (success) return;
  if (clean) return toggle();
  if (phase === "cover" || phase === "done") observe();
  else if (phase === "observe") {
    capture();
    set("shut");
  } else set("observe");
}
function toggle() {
  if (phase === "shut") return;
  clean = !clean;
  set(phase);
}
function back() {
  clean = false;
  tx = W / H < 1 ? -0.17 : 0;
  ty = 0.014;
  set("cover");
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else
    document.documentElement.requestFullscreen?.().catch(() => {
      $("full").hidden = true;
    });
}
$("full").onclick = fullscreen;
$("hide").onclick = toggle;
$("back").onclick = back;
$("start").onclick = $("next").onclick = next;
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "Space") {
    e.preventDefault();
    next();
  }
  if (e.code === "KeyH") toggle();
  if (e.code === "KeyF") fullscreen();
  if (e.code === "Escape") back();
});
// Extract a small edge map from the player's last visible frame, not a reference illustration.
function capture() {
  view.render(clock, yaw, pitch);
  const a = document.createElement("canvas"),
    w = (a.width = 480),
    h = (a.height = Math.min(760, Math.round((w * H) / W))),
    g = a.getContext("2d", { willReadFrequently: true });
  g.drawImage($("world"), 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h),
    d = img.data,
    b = new Float32Array(w * h);
  for (let i = 0; i < b.length; i++)
    b[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  d.fill(0);
  for (let i = w + 1; i < b.length - w - 1; i++) {
    const x = b[i + 1] - b[i - 1],
      y = b[i + w] - b[i - w];
    d[4 * i] = 155;
    d[4 * i + 1] = 227;
    d[4 * i + 2] = 216;
    d[4 * i + 3] = Math.max(0, Math.hypot(x, y) - 26) * 1.8;
  }
  g.putImageData(img, 0, 0);
  mask = a;
}
const hypot = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const point = (e) => [
  (e.clientX - W * 0.5) / scale,
  (e.clientY - H * 0.46) / scale,
];
function readStroke() {
  // Equal arc-length resampling stops pauses and events per second affecting the score.
  let p = stroke[0],
    length = 0;
  trace = [p];
  for (let q of stroke.slice(1)) {
    let d = hypot(p, q);
    length += d;
    for (let i = 0.005; i < d; i += 0.005)
      trace.push([
        p[0] + ((q[0] - p[0]) * i) / d,
        p[1] + ((q[1] - p[1]) * i) / d,
      ]);
    trace.push(q);
    p = q;
  }
  if (length < 0.73 || length > 2.16) return "围着光点画一圈，别重复描线。";
  if (hypot(trace[0], p) > 0.139) return "让终点靠近起笔的地方。";
  let covered = new Set(),
    error = 0;
  for (let [x, y] of trace) {
    error += Math.abs(Math.hypot(x, y) - 0.212);
    covered.add(Math.floor(((Math.atan2(y, x) + pi) * 48) / tau) % 48);
  }
  if (covered.size < 42 || error / trace.length > 0.054)
    return "让线条沿着光点围成的圆弧走。";
  return "";
}
ink.onpointerdown = (e) => {
  if (success || drag || e.button !== 0) return;
  ink.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, tx, ty, e.pointerId];
  if (phase === "shut") {
    stroke = [point(e)];
    $("note").textContent = "";
  }
};
ink.onpointermove = (e) => {
  if (!drag || drag[4] !== e.pointerId) return;
  if (phase === "shut") stroke.push(point(e));
  else {
    tx = clamp(drag[2] + (e.clientX - drag[0]) / scale, -0.71, 0.71);
    ty = clamp(drag[3] + (e.clientY - drag[1]) / scale, -0.34, 0.35);
    dirty = true;
  }
};
ink.onpointercancel = () => {
  drag = null;
  stroke = [];
};
ink.onpointerup = (e) => {
  if (!drag || drag[4] !== e.pointerId) return;
  let click = Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]) < 5;
  drag = null;
  if (clean && click) return toggle();
  if (phase !== "shut") return;
  stroke.push(point(e));
  const error = readStroke();
  if (error) {
    miss++;
    $("note").textContent = error;
    stroke = [];
  } else {
    success = performance.now();
    $("note").textContent = "光圈已接通";
    $("next").style.visibility = "hidden";
  }
};
function arc(r, a, b, color, width = 0.0015) {
  ctx.beginPath();
  ctx.arc(0, 0, r, a, b);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function dream(elapsed, now) {
  let progress = success ? clamp((now - success) / 1150, 0, 1) : 0;
  ctx.fillStyle = "#071416";
  ctx.fillRect(0, 0, W, H);
  if (mask) {
    ctx.globalAlpha = 0.6 * Math.max(0, 1 - elapsed / 3);
    ctx.drawImage(mask, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(W * 0.5, H * 0.46);
  ctx.scale(scale, scale);
  let aura = ctx.createRadialGradient(0, 0, 0.03, 0, 0, 0.445);
  aura.addColorStop(0, "#16404755");
  aura.addColorStop(0.5, "#29646b39");
  aura.addColorStop(1, "#0c272900");
  ctx.fillStyle = aura;
  ctx.fillRect(-0.5, -0.5, 1, 1);
  for (let i = 0; i < 96; i++) {
    let a = (i * tau) / 96;
    arc(
      0.316,
      a,
      a + 0.003,
      i % 8 === 0 ? "#81b2a3" : "#456963",
      i % 8 === 0 ? 0.018 : 0.005,
    );
  }
  arc(0.34, 0, tau, "#51847e44");
  arc(0.289, 0, tau, "#51847e44");
  arc(0.212, 0, tau, miss > 1 ? "#dce4ba85" : "#dce4ba22");
  ctx.shadowColor = "#f6db7b";
  ctx.shadowBlur = 14;
  for (let i = 0; i < 12; i++) {
    let a = (i * tau) / 12;
    arc(0.212, a - 0.014, a + 0.014, "#fff5bf", 0.008);
    arc(0.212, a + 0.029, a + 0.082 + progress * 0.46, "#f4d48b9c", 0.002);
  }
  if (stroke.length) {
    ctx.beginPath();
    ctx.shadowColor = "#79f9df";
    ctx.strokeStyle = "#dcfff5";
    ctx.lineWidth = 0.005;
    ctx.lineCap = ctx.lineJoin = "round";
    let f = progress * progress;
    for (let [x, y] of stroke) {
      let k = 1 - f + (0.212 * f) / Math.max(0.002, Math.hypot(x, y));
      ctx.lineTo(x * k, y * k);
    }
    ctx.stroke();
  }
  if (success) arc(0.212, 0, progress * tau, "#ffffd9", progress * 0.007);
  ctx.restore();
  if (progress >= 1) {
    $("next").style.visibility = "";
    set("done");
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(80, now - last);
  if (dt < 30 && !dirty) return;
  last = now;
  let elapsed = (now - since) / 1000;
  ctx.clearRect(0, 0, W, H);
  if (phase === "shut") {
    dream(elapsed, now);
    return;
  }
  if (!reduced) clock += dt * 0.001;
  const change = Math.abs(tx - yaw) + Math.abs(ty - pitch);
  if (dirty || change > 0.00015 || !reduced) {
    let k = reduced ? 1 : 1 - Math.exp(-dt * 0.016);
    yaw += (tx - yaw) * k;
    pitch += (ty - pitch) * k;
    let sun = view.render(clock, yaw, pitch);
    $("halo").style.setProperty("--x", 50 * (sun.x + 1) + "%");
    $("halo").style.setProperty("--y", 50 * (1 - sun.y) + "%");
    dirty = false;
  }
  if (phase === "done" && elapsed < 1.55 && !reduced) {
    ctx.fillStyle = "#071416";
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(
      W / 2,
      H * 0.46,
      Math.hypot(W, H) * 0.63 * (1 - (1 - elapsed / 1.55) ** 2),
      0,
      tau,
    );
    ctx.fill("evenodd");
  }
}
try {
  view = room($("world"));
  size();
  addEventListener("resize", size);
  set("cover");
  frame(performance.now());
  $("wait").hidden = true;
} catch (err) {
  $("wait").textContent = "请使用开启硬件加速的 Edge 或 Chrome 打开本页。";
  console.error(err);
}
