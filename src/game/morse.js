// The two messages live outside the route and have no effect on gesture scoring.
const alphabet =
  ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --..".split(
    " ",
  );
// Durations in dots. A longer silence separates clauses and marks the loop.
function message(pinyin) {
  const pulses = [];
  let length = 0,
    gap = 0;
  for (const letter of pinyin) {
    if (letter === " " || letter === ",") {
      gap = letter === "," ? 11 : 7;
      continue;
    }
    for (const mark of alphabet[letter.charCodeAt(0) - 65]) {
      const start = length + gap;
      length = start + (mark === "." ? 1 : 3);
      pulses.push([start, length]);
      gap = 1;
    }
    gap = 3;
  }
  return { pulses, period: length + 15 };
}
const seedCode = message("XING DE XIAN SHENG YU GUANG");
const deskCode = message("DE YI XUN XIN ER SHENG,XIANG GUANG ER ZHANG");
const dotSeconds = 0.24;
function morsePower(code, seconds) {
  if (seconds < 0) return 0;
  const u = (seconds / dotSeconds) % code.period;
  for (const [begin, end] of code.pulses) {
    if (u >= begin && u < end) return ease(Math.min(u - begin, end - u) / 0.15);
  }
  return 0;
}
function signal(code, t, x, y, size) {
  if (reduced()) return;
  const v = morsePower(code, t);
  light("gray", x, y, size * 2.9, v * 0.26);
  light("gray", x, y, size, v * 0.92);
}
// Time is measured from the most recent uninterrupted rest in the closed-eye view.
let seedStart = 0,
  released = null;
function seedPose(t) {
  if (t < 1.65) return null;
  const [x, y] = screen(lamps[3]);
  const k = Math.min(1.3, Math.max(0.75, Math.min(w, h) / 650));
  const spotY = y > h * 0.64 && x > w * 0.64 ? h * 0.24 : h * 0.73;
  const u = reduced() ? 1 : clamp((t - 1.65) / 2.85);
  const rest = (1 - u) ** 2,
    gust = sin(PI * u) ** 2;
  return {
    x: w * 0.81 + (w * 0.19 + 45 * k) * rest + 16 * k * gust * sin(2 * PI * u),
    y:
      spotY -
      Math.min(h * 0.19, 125) * rest -
      24 * k * gust * sin(2.4 * PI * u),
    angle: reduced()
      ? 0.45
      : 0.45 + 0.22 * gust * sin(PI * 3 * u) + 0.046 * sin(t * 1.55),
    alpha: ease((t - 1.65) / 0.85),
    k,
    t,
  };
}
function seedBody(p, fade) {
  const { x, y, k, angle, t, alpha } = p;
  g.save();
  g.globalAlpha = alpha * fade;
  g.translate(x, y);
  g.scale(k, k);
  g.save();
  g.rotate(angle);
  // A single achene hanging from a translucent fan of filaments.
  g.lineCap = "round";
  g.strokeStyle = "#a4bcbb88";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(2, -13, 0, -24);
  g.stroke();
  for (let i = -14; i <= 14; i++) {
    const a = i / 14,
      span = 18 + sin(i * 3.7) * 2;
    const ex = span * sin(a * 1.25),
      ey = -24 - span * cos(a * 1.25) * 0.77;
    g.strokeStyle = `rgba(191,213,211,${0.27 + 0.15 * cos(i * 1.6)})`;
    g.lineWidth = 0.65;
    g.beginPath();
    g.moveTo(0, -24);
    g.quadraticCurveTo(ex * 0.46, -30 - 3 * cos(a * 1.25), ex, ey);
    g.stroke();
    light("gray", ex, ey, 2, 0.31);
  }
  g.fillStyle = "#bad3cb94";
  g.beginPath();
  g.ellipse(0, 0, 1.6, 5.2, 0.07, 0, T);
  g.fill();
  g.restore();
  signal(seedCode, t - 4.5, 0, 0, 11);
  g.restore();
}
// Each strand leaves from a point on the original fan or stem. Its sampled path
// makes the same short streak at 30 fps and at 120 fps.
function releaseSeed(t) {
  const pose = seedPose(t - seedStart);
  if (pose && pose.x < w + 8 * pose.k) released = { pose, at: t };
  seedStart = Infinity;
}
function seedLight(t) {
  const pose = seedPose(t - seedStart);
  if (pose) seedBody(pose, 1);
  if (!released) return;
  const { pose: p, at } = released,
    dt = t - at;
  if (dt >= 1.12) {
    released = null;
    return;
  }
  const fade = 1 - ease(dt / 0.38);
  if (fade > 0) seedBody(p, fade);
  if (reduced()) return;
  g.save();
  g.translate(p.x, p.y);
  g.scale(p.k, p.k);
  g.globalCompositeOperation = "lighter";
  const ca = cos(p.angle),
    sa = sin(p.angle);
  for (let i = 0; i < 50; i++) {
    const a = ((i % 29) - 14) / 14,
      span = 18 + 2 * sin(((i % 29) - 14) * 3.7);
    const r = i < 29 ? 1 : i < 40 ? 0.55 : 0;
    const dx = span * sin(1.25 * a) * r,
      dy = r ? -24 - span * cos(1.25 * a) * 0.77 * r : -(i - 40) * 2.5;
    const x0 = dx * ca - dy * sa,
      y0 = dx * sa + dy * ca;
    const wave = sin(i * 38.3),
      v = clamp((dt - 0.098 * (1 + wave)) / (0.79 + 0.11 * cos(i * 9)));
    const power = p.alpha * ease(v / 0.14) * (1 - ease((v - 0.12) / 0.88));
    if (power < 0.002) continue;
    for (let j = 0; j < 8; j++) {
      const q = Math.max(0, v - j * 0.012),
        drift = q * (0.36 + 0.64 * q);
      const x = x0 - (85 + 38 * wave) * drift + q * 14 * sin(i + q * 5);
      const y =
        y0 - (28 + 45 * cos(i * 2.37)) * q + 13 * sin(q * PI * 1.7) * wave;
      const f = power * (1 - j / 8) ** 2;
      light(i % 5 ? "core" : "hot", x, y, 2.3 + (1 + wave) * 0.6, f * 0.34);
      if (!j) light("mist", x, y, 12 + 7 * q, f * 0.19);
    }
  }
  g.restore();
}
const deskPosition = () => screen([454, 540]);
function deskSignal(age) {
  if (age < 2.5) return;
  const [x, y] = deskPosition();
  const r = Math.min(21, Math.max(15, view.s * 18));
  // Set the small light apart from the bright Sobel contours behind it.
  const shade = g.createRadialGradient(x, y, 0, x, y, r * 1.7);
  shade.addColorStop(0, "#020708f2");
  shade.addColorStop(0.45, "#020708a0");
  shade.addColorStop(1, "#02070800");
  g.save();
  g.globalAlpha = ease((age - 2.5) / 0.32);
  g.fillStyle = shade;
  g.fillRect(x - 2 * r, y - 2 * r, 4 * r, 4 * r);
  light("gray", x, y, r * 0.61, reduced() ? 0.92 : 0.34);
  g.restore();
  signal(deskCode, age - 2.5, x, y, r);
}
