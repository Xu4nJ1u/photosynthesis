const { PI, sin, cos } = Math;
const tau = 2 * PI;
const centers = [260, 600, 940];
const ink = "#e2d7b5";
const amber = { edge: "#da8025", light: "#ffb952", core: "#fff0b6" };
const mint = { edge: "#2cb490", light: "#71ffca", core: "#d9fff0" };

function layer(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d");
}

function ramp(g, ...colors) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function box(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}

function stroke(c, path, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(path);
}

// Keep the half-periods separate: never interpolate across a phase jump.
function trace(i, turn) {
  const path = new Path2D();
  for (let j = 0; j <= 100; j++) {
    const u = j / 100;
    path.lineTo(
      centers[i] + (u - 0.5) * 340,
      240 - 90 * sin(PI * (i + u + turn / 2)),
    );
  }
  return path;
}

function scope(c, target) {
  // Pressed lip, copper gasket, then the deep rubber surround of the tube.
  const bevel = (a, b) => ramp(c.createLinearGradient(0, 80, 0, 402), a, b);
  box(c, 39, 80, 1122, 324, 55, bevel("#101918", "#99a798"));
  box(c, 42, 83, 1116, 317, 52, bevel("#d7a974", "#794329"));
  box(c, 46, 87, 1108, 308, 49, bevel("#493021", "#efb675"));
  box(c, 49, 90, 1102, 302, 46, bevel("#020a0b", "#263331"));
  const glass = new Path2D(
    "M110 110 Q600 93 1090 110 Q1134 112 1136 149 Q1141 240 1136 331 Q1134 368 1090 370 Q600 387 110 370 Q66 368 64 331 Q59 240 64 149 Q66 112 110 110Z",
  );
  c.save();
  c.clip(glass);
  c.save();
  c.translate(600, 240);
  c.scale(3.7, 1);
  c.fillStyle = ramp(
    c.createRadialGradient(0, 0, 8, 0, 0, 176),
    "#11372e",
    "#0c2b23",
    "#010b0c",
  );
  c.fillRect(-160, -150, 320, 300);
  c.restore();

  for (let j = -15; j <= 15; j++) {
    const x = 600 + j * 34;
    c.fillStyle = Math.abs(j) % 10 === 5 ? "#95d8ac66" : "#8fd9b126";
    c.fillRect(x, 115, 1, 250);
    c.fillStyle = "#b3ecc588";
    c.fillRect(x - 1, 235, 2, 10);
  }
  for (let j = -4; j <= 4; j++) {
    c.fillStyle = j ? "#8fd9b12b" : "#b5e3bf80";
    c.fillRect(80, 240 + j * 30, 1040, 1);
  }
  for (const x of [90, 430, 770, 1110]) {
    for (const s of [-1, 1]) {
      c.fillStyle = "#bbdebcac";
      c.beginPath();
      c.moveTo(x - 7, 240 + s * 121);
      c.lineTo(x + 7, 240 + s * 121);
      c.lineTo(x, 240 + s * 111);
      c.fill();
    }
  }
  c.setLineDash([10, 8]);
  for (const path of target) stroke(c, path, 3.5, "#dcffe4ac");
  c.setLineDash([]);
  c.fillStyle = "#00080738";
  for (let y = 100; y < 380; y += 4) c.fillRect(55, y, 1090, 1.3);
  // Large soft reflection and a thin, curved glint from the overhead strip.
  c.fillStyle = ramp(
    c.createLinearGradient(0, 96, 0, 218),
    "#d7ffed26",
    "#d7ffed00",
  );
  c.fill(new Path2D("M60 96H750L550 236H60Z"));
  stroke(c, new Path2D("M99 125 Q187 110 421 113"), 4, "#dfffe627");
  stroke(c, glass, 12, "#000b0c66");
  c.restore();
}

function screw(c, x, y, angle) {
  c.save();
  c.translate(x, y);
  dot(c, 0, 2, 17, "#98a592");
  dot(c, 0, 0, 17, "#0d1918");
  dot(
    c,
    0,
    0,
    14,
    ramp(
      c.createLinearGradient(-5, -13, 5, 13),
      "#f2dfb8",
      "#645d4d",
      "#232929",
    ),
  );
  dot(
    c,
    0,
    0,
    11,
    ramp(c.createLinearGradient(-7, -8, 7, 8), "#96896a", "#dbcea5", "#79705b"),
  );
  c.rotate(angle);
  box(c, -11, -1, 22, 5, 1, "#f9e7bf");
  box(c, -11, -2, 22, 4, 1, "#24221b");
  c.restore();
}

// Light and cast shadows stay put as the fluting and inlaid index turn over them.
function dial(c, x, index) {
  c.save();
  c.translate(x, 574);
  const metal = (...colors) =>
    ramp(c.createLinearGradient(-40, -97, 40, 97), ...colors);
  const shadow = c.createRadialGradient(6, 13, 90, 6, 13, 129);
  dot(c, 6, 13, 129, ramp(shadow, "#020909ed", "#0209099a", "#02090900"));
  dot(c, 0, 0, 119, metal("#0a1516", "#879c90"));
  dot(c, 0, 0, 116, metal("#110f0c", "#564731", "#251711"));
  dot(c, 0, 0, 112, metal("#ffd698", "#9e6337", "#54321d", "#cc8f54"));
  dot(c, 0, 0, 107, "#0b1110");
  dot(c, 0, 0, 103, metal("#9ea89a", "#4d5a54", "#151e21", "#080f11"));
  dot(c, 0, 0, 84, metal("#c3c7af", "#394543", "#151919"));
  dot(c, 0, 0, 81, "#172221");
  dot(c, 0, 0, 76, metal("#ffefbf", "#bb9769", "#694629"));
  dot(c, 0, 0, 71, metal("#f6e9ca", "#d1c4a3", "#91866b"));
  for (let r = 30; r <= 68; r += 3) {
    const groove = new Path2D();
    groove.arc(0, 0, r, 0, tau);
    stroke(c, groove, 0.8, "#5b42201f");
  }
  screw(c, 0, 0, 0);
  c.save();
  for (let j = 0; j < 48; j++) {
    const main = j % 12 === 0;
    const length = main ? 22 : j % 3 ? 7 : 13;
    const w = main ? 8 : 3;
    box(c, -w / 2, -125 - length, w, length, 1, main ? ink : "#c9c3a6bc");
    c.rotate(tau / 48);
  }
  c.restore();
  // Silk-screened channel marks cut from the same stencil as the tick marks.
  for (let j = 0; j <= index; j++) {
    const left = 14 * (j - index / 2);
    box(c, left - 3, 159, 6, 24, 0, ink);
    for (const y of [159, 179]) box(c, left - 6, y, 12, 4, 0, ink);
  }
  for (const dx of [-86, 36]) box(c, dx, 170, 50, 2, 0, "#c9c3a685");
  c.restore();
}

function rotor(tone) {
  const c = layer(212, 212);
  c.translate(106, 106);
  for (let j = 0; j < 48; j++) {
    box(c, -4, -103, 8, 17, 3, "#000509ad");
    box(c, -3, -101, 1.5, 14, 0.7, "#f2ebcb4d");
    c.rotate(tau / 48);
  }
  box(c, -11, -101, 22, 80, 6, "#fff3ce8a");
  box(c, -11, -103, 22, 80, 6, "#17201e");
  box(c, -6, -98, 12, 70, 3, tone.edge);
  box(c, -4, -97, 8, 67, 2, tone.light);
  box(c, -4, -97, 8, 12, 2, tone.core);
  return c.canvas;
}

function plate(target) {
  const c = layer(1200, 800);
  const finish = (...colors) =>
    ramp(c.createLinearGradient(270, 0, 550, 800), ...colors);
  c.fillStyle = "#101e20";
  c.fillRect(0, 0, 1200, 800);
  box(c, 2, 2, 1196, 796, 38, finish("#afbaa6", "#51635b", "#0b1515"));
  box(c, 9, 9, 1182, 782, 32, "#172323");
  box(
    c,
    12,
    12,
    1176,
    776,
    30,
    finish("#718478", "#405753", "#293f3f", "#1b3031"),
  );
  // Double-crest maker's stamp and a single bus to the output jewel.
  const stamp = new Path2D(
    "M78 49H90 C99 49 100 32 110 32 S120 66 130 66 S141 32 151 32 S161 49 171 49 H184",
  );
  stroke(c, stamp, 5, ink);
  for (const y of [44, 52]) box(c, 198, y, 762, 3, 0, "#d7cca998");
  c.fillStyle = ink;
  c.fill(new Path2D("M989 29H1003L991 45H1004L979 69L986 51H974Z"));
  c.font = "900 48px Arial, sans-serif";
  c.fillText("07", 1060, 66);
  dot(c, 1031, 48, 21, finish("#d0c49c", "#453327"));
  dot(c, 1031, 48, 18, "#0e1515");
  scope(c, target);
  centers.forEach((x, i) => dial(c, x, i));
  for (const x of [43, 1157]) {
    screw(c, x, 45, x * 0.27);
    screw(c, x, 755, x * 0.17);
    for (let j = 0; j < 7; j++) {
      const y = 490 + j * 27;
      box(c, x - 16, y + 2, 32, 10, 5, "#95a49380");
      box(c, x - 16, y, 32, 10, 5, "#0b191b");
    }
  }

  // Seeded grain tile and chipped enamel along exposed edges, baked only once.
  let seed = 717;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tile = layer(192, 192);
  const noise = tile.createImageData(192, 192);
  for (let i = 0; i < noise.data.length; i += 4) {
    const shade = random() < 0.5 ? 0 : 255;
    noise.data.fill(shade, i, i + 3);
    noise.data[i + 3] = random() * 15;
  }
  tile.putImageData(noise, 0, 0);
  c.fillStyle = c.createPattern(tile.canvas, "repeat");
  c.fillRect(0, 0, 1200, 800);
  for (let j = 0; j < 450; j++) {
    c.save();
    c.translate(600, 400);
    c.rotate((j * PI) / 2);
    const [span, depth] = j % 2 ? [400, 600] : [600, 400];
    c.translate(
      (random() * 2 - 1) * (span - 40),
      12 - depth + random() ** 3 * 22,
    );
    c.rotate(random() * 0.7 - 0.35);
    const w = 1 + 16 * random() ** 3;
    box(c, 0, 1, w, 2.5, 1, "#ffe2ab5e");
    box(c, 0, 0, w, 2, 1, j % 3 ? "#1f1e1bbe" : "#a45b2dc4");
    c.restore();
  }
  return c.canvas;
}

export function createDialFace() {
  const c = layer(1200, 800);
  const target = centers.map((_, i) => trace(i, 0));
  const base = plate(target);
  const rotors = [rotor(amber), rotor(mint)];
  const halo = new Path2D();
  halo.arc(0, 0, 117, 0, tau);
  const sweep = ramp(
    c.createLinearGradient(-120, 0, 0, 0),
    "#a6ffce00",
    "#a6ffce13",
  );

  function paint(turns, hover, powered, time, quiet) {
    c.drawImage(base, 0, 0);
    if (!quiet) {
      c.save();
      c.beginPath();
      c.rect(90, 120, 1020, 240);
      c.clip();
      c.translate(90 + ((time * 380) % 1140), 0);
      c.fillStyle = sweep;
      c.fillRect(-120, 120, 120, 240);
      c.restore();
    }
    const bus = powered ? mint : amber;
    dot(
      c,
      1031,
      48,
      32,
      ramp(
        c.createRadialGradient(1031, 48, 7, 1031, 48, 32),
        bus.light + "80",
        bus.light + "00",
      ),
    );
    dot(
      c,
      1031,
      48,
      14,
      ramp(
        c.createRadialGradient(1027, 43, 2, 1031, 48, 15),
        bus.core,
        bus.light,
        bus.edge,
      ),
    );
    dot(c, 1026, 42, 3, "#ffffff");

    c.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const turn = turns[i] % 4;
      const matched = Math.abs(turn - 4 * Math.round(turn / 4)) < 1e-6;
      const tone = matched ? mint : amber;
      const path = matched ? target[i] : trace(i, turn);
      if (hover === i) {
        c.fillStyle = tone.light + "10";
        c.fillRect(centers[i] - 170, 120, 340, 240);
      }
      stroke(c, path, 29, tone.edge + "19");
      stroke(c, path, 17, tone.edge + "42");
      stroke(c, path, 9, tone.edge);
      stroke(c, path, 6, tone.light);
      stroke(c, path, 2.5, tone.core);
      c.save();
      c.translate(centers[i], 574);
      if (hover === i) {
        stroke(c, halo, 16, tone.light + "4d");
        stroke(c, halo, 5, tone.core);
      }
      c.rotate((turn * PI) / 2);
      c.drawImage(rotors[matched ? 1 : 0], -106, -106);
      c.restore();
    }
  }

  return { canvas: c.canvas, paint };
}
