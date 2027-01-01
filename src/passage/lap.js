// First-person close-up in the 1440 × 900 camera frame. All poses are seekable.
const ink = "#193635",
  enamel = "#ffc42e",
  gold = "#cc9352";
const { sin, cos, PI } = Math;
const ease = (a, b, t) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

// Only fixed outlines go into this cache. No per-frame poses or canvas state.
const outlines = new Map();
function path(d) {
  if (!outlines.has(d)) outlines.set(d, new Path2D(d));
  return outlines.get(d);
}
function paint(g, d, fill, edge, width = 1) {
  const shape = typeof d === "string" ? path(d) : d;
  if (fill) {
    g.fillStyle = fill;
    g.fill(shape);
  }
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = width;
    g.stroke(shape);
  }
}
function oval(g, x, y, rx, ry, fill) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, 2 * PI);
  g.fillStyle = fill;
  g.fill();
}
function stops(gradient, colors) {
  colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
  return gradient;
}
function strip(g, x, y, u, v, ...colors) {
  return stops(g.createLinearGradient(x, y, u, v), colors);
}
function round(g, x, y, r, ...colors) {
  return stops(g.createRadialGradient(x, y, 0, x, y, r), colors);
}
function pool(g, x, y, rx, ry, color) {
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  oval(g, 0, 0, 1, 1, round(g, 0, 0, 1, color, "transparent"));
  g.restore();
}
function brass(g, r) {
  return strip(
    g,
    -r,
    0,
    r,
    0,
    "#855335",
    "#ffe9a3",
    gold,
    "#844425",
    "#ffce82",
    "#92532b",
  );
}
function pin(g, x, y, r) {
  g.save();
  g.translate(x, y);
  g.scale(1, 0.83);
  oval(g, 0, 1, r + 1, r + 1, "#fff4cf8c");
  oval(g, 0, 0, r, r, ink);
  oval(g, 0, 0, r * 0.79, r * 0.79, brass(g, r));
  oval(g, 0, 0, r * 0.46, r * 0.46, "#694636");
  oval(g, -0.1 * r, -0.1 * r, r * 0.31, r * 0.28, "#273836");
  g.restore();
}
function wear(g, x, y, angle) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const scuffs = "M-9 4l8 -3 M-5 6l14 -6 M5 4l2 -1 M14 -4l2 -1 M18 -6h.6";
  paint(g, scuffs, null, "#fffae4a8", 1.3);
  g.translate(0, -1);
  paint(g, scuffs, null, "#80452155", 1.1);
  g.restore();
}

// Leather caps of the swivel chair, receding towards the knees.
function armrest(g) {
  const pad = "M-71 0Q-62 -26 -14 -26L45 -26Q84 -26 98 19L228 488H-49Z";
  paint(
    g,
    pad,
    strip(g, -73, 0, 112, -44, ink, "#55615a", "#272e2b", "#151c19"),
  );
  paint(
    g,
    "M-59 4Q-58 -19 -17 -20L48 -20Q80 -19 89 14L219 488H-11Z",
    strip(
      g,
      -64,
      0,
      93,
      -34,
      "#492b23",
      "#a45f3a",
      "#75422c",
      "#613726",
      "#321e1a",
    ),
    "#c68f59",
    1.6,
  );
  g.save();
  g.setLineDash([5, 5]);
  paint(
    g,
    "M-28 420L-52 11Q-52 -12 -16 -12H46Q73 -12 80 12L195 440",
    null,
    "#e7ac71a0",
    1.55,
  );
  g.restore();
  pool(g, 8, 17, 85, 34, "#ffbc6352");
}

function knee(g, side, leave, lift) {
  g.save();
  g.translate(720 + side * (236 - 23 * lift), 748 - side * 14 + 417 * lift);
  g.scale(side, 1);
  g.rotate(0.075 - lift * 0.16);
  const leg = "M-175 -3C-182 -225 153 -243 178 -35L211 460H-219Z";
  paint(
    g,
    leg,
    strip(
      g,
      -192,
      0,
      192,
      0,
      "#534f44",
      "#b4ac91",
      enamel,
      "#e2c5a1",
      "#837d6e",
      "#41443e",
    ),
  );
  paint(
    g,
    "M-181 72Q-2 186 185 65L181 -8H-176Z",
    strip(g, -177, 0, 179, 0, ink, "#63706a", "#112120", ink),
  );
  paint(g, "M-181 76Q-2 192 185 69", null, brass(g, 180), 5);
  const shell =
    "M-180 23C-201 -88 -136 -195 -17 -197C106 -201 176 -120 182 -10Q190 55 128 77C55 104 -65 104 -132 77Q-174 66 -180 23Z";
  paint(
    g,
    shell,
    round(
      g,
      -63,
      -140,
      298,
      "#ffefae",
      "#ffd547",
      enamel,
      "#e19c19",
      "#905817",
      "#513514",
    ),
    "#a87a4f",
    2,
  );
  paint(
    g,
    "M-180 -38C-167 -144 -91 -193 -18 -194Q49 -196 95 -159",
    null,
    strip(g, -180, 0, 95, 0, "#ffdd9255", "#fffada", "#fff5cf", "#ffedb524"),
    4,
  );
  paint(g, "M-158 55Q-58 120 106 78", null, "#ffe39b85", 2);
  paint(
    g,
    "M-176 -73Q-135 -72 -128 -34Q-123 20 -76 25L75 25Q127 23 134 -25Q137 -61 174 -61",
    null,
    "#96653c99",
    2.1,
  );
  pin(g, -147, -28, 7);
  pin(g, 152, -24, 7);
  wear(g, -105, -75, -0.4);
  wear(g, 49, 51, 0.14);
  // The diffuse occlusion moves off the cap as the palm clears it.
  g.clip(path(shell));
  g.globalAlpha *= 1 - ease(0, 0.76, leave);
  pool(g, 59 + leave * 196, -24, 228, 155, "#392419dc");
  pool(g, 3 + leave * 224, -61, 158, 105, "#392619ab");
  g.restore();
}

// Local +Y runs down the forearm. Keep the far end beyond the camera crop.
function forearm(g, bend) {
  g.save();
  g.translate(0, 79);
  g.rotate(bend);
  paint(
    g,
    "M-51 -44H51L63 110H-65Z",
    strip(
      g,
      -58,
      0,
      58,
      0,
      ink,
      "#70847b",
      "#223734",
      "#0d1716",
      "#53584b",
      ink,
    ),
  );
  for (const y of [4, 15, 26, 37]) {
    g.translate(0, y);
    paint(g, "M-51 0Q-2 28 52 0", null, "#0f1e1e", 7);
    paint(g, "M-51 -2Q-2 24 52 -2", null, "#a4ac93", 1.5);
    g.translate(0, -y);
  }
  const sleeve =
    "M-75 79Q-65 24 -46 31Q0 50 49 31Q66 28 77 79C114 222 92 354 156 655H-166C-106 348 -115 226 -75 79Z";
  paint(
    g,
    sleeve,
    strip(
      g,
      -97,
      0,
      98,
      0,
      "#8e4e19",
      "#f7b02c",
      "#fff0a5",
      enamel,
      "#f2ac16",
      "#c9840c",
      "#935515",
      "#593717",
    ),
    "#855937",
    2,
  );
  g.clip(path(sleeve));
  paint(g, "M-74 41Q-1 86 74 41", null, brass(g, 75), 13);
  paint(g, "M-74 50Q-1 94 74 50", null, "#734926", 2);
  paint(
    g,
    "M-88 93Q-4 147 88 93M61 108Q54 148 68 190T81 480",
    null,
    "#7f5e4499",
    2,
  );
  paint(g, "M-72 88Q-83 126 -85 201", null, "#fff5cd8a", 5);
  pin(g, 40, 91, 5);
  wear(g, -36, 137, -0.55);
  pool(g, 2, 26, 103, 78, "#462c1c98");
  g.restore();
}

// A phalanx runs from the joint at (0,0) to (0,-length). The terminal
// hemisphere remains round as the projected bone shortens under flexion.
function segment(g, r, length, tip) {
  const shape = new Path2D();
  const h = tip ? r : r * 0.47;
  shape.ellipse(0, -length, r, h, 0, PI, 2 * PI);
  shape.bezierCurveTo(r * 1.04, -length * 0.55, r, 0, r * 0.88, 3);
  shape.bezierCurveTo(r * 0.52, 13, -r * 0.56, 13, -r * 0.88, 3);
  shape.quadraticCurveTo(-r, 0, -r, -length);
  shape.closePath();
  paint(
    g,
    shape,
    strip(
      g,
      -r,
      0,
      r,
      0,
      "#e3aa64",
      "#ffcc53",
      "#ffeda5",
      enamel,
      "#e69d11",
      "#ba7415",
      "#75441b",
    ),
    "#855733",
    1.3,
  );
  g.save();
  g.clip(shape);
  pool(g, -r * 0.15, -length - h * 0.7, r * 1.25, h * 1.45, "#ffffe9ef");
  if (tip) {
    // Light catches the upper lip while the underside turns into the socket.
    g.beginPath();
    g.arc(0, -length, r - 1.7, 3.55, 5.63);
    g.strokeStyle = "#fff8d1c2";
    g.lineWidth = 1.7;
    g.stroke();
  }
  pool(g, 0, 11, 2.1 * r, 21, "#64351eae");
  oval(g, -r * 0.43, -length - 0.39 * h, r * 0.25, 1.65, "#fffdf0e5");
  g.restore();
}

function finger(g, x, y, r, base, end, a, b) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  oval(g, 0, 3, r + 1.1, 19, ink);
  g.save();
  g.translate(0, -base);
  g.rotate(b - a);
  oval(g, 0, 0, r * 0.94, 17, ink);
  segment(g, r * 0.96, end, true);
  // The curled pad progressively turns away from the window.
  const shade = 1 - ease(2, 24, end);
  if (shade) {
    g.globalAlpha *= shade;
    pool(g, 1, -end + 3, r, r, "#4f3629ac");
  }
  g.restore();
  segment(g, r, base - 0.92 * r, false);
  g.translate(0, -base + 0.92 * r);
  g.scale(r / 23, r / 23);
  paint(g, "M-22 1Q-2 -17 22 1", null, brass(g, 22), 3.5);
  paint(g, "M-21 4Q-3 -12 21 4", null, "#fff6d3ad", 1.3);
  g.restore();
}

function palm(g, power) {
  const shell =
    "M-98 -11C-96 -66 -77 -70 -46 -69L35 -68Q85 -67 96 -30C107 16 86 61 57 78Q8 104 -55 80C-83 68 -101 32 -98 -11Z";
  paint(
    g,
    shell,
    round(
      g,
      -38,
      -48,
      157,
      "#fffdee",
      "#ffdb67",
      enamel,
      "#ffb317",
      "#d78613",
      "#985919",
      "#49483c",
    ),
    "#906039",
    1.7,
  );
  paint(
    g,
    "M-94 -33Q-89 -68 -46 -66L35 -65Q62 -65 75 -52",
    null,
    "#fffbe2b5",
    3.8,
  );
  paint(g, "M-88 44C-69 96 66 110 92 26", null, brass(g, 90), 4.8);
  paint(
    g,
    "M-90 33Q-67 16 -67 -12Q-66 -32 -44 -33L46 -32Q63 -32 67 -12Q70 12 91 26",
    null,
    "#a976477b",
    1.8,
  );
  paint(g, "M-57 -26Q-42 -32 26 -29", null, "#fffdeca3", 1.9);
  pin(g, 76, -29, 4.6);
  pin(g, -74, -31, 4.6);
  wear(g, 40, 41, -0.66);
  // Recessed enamel insert and a single mint pilot light, flush with the back.
  oval(g, 2, 19, 17, 14, "#fff6d4b3");
  oval(g, 2, 17, 17, 14, brass(g, 19));
  oval(g, 2, 17, 14, 11.6, ink);
  oval(g, 2, 17, 9, 7.5, round(g, 0, 14, 12, "#edfff3", "#8bebc6", "#287967"));
  g.save();
  g.globalAlpha *= power;
  pool(g, 2, 17, 40, 33, "#78ffd7b0");
  oval(g, 2, 17, 7.6, 6.7, "#bdffe4");
  g.restore();
}

// Knuckle x/y, finger radius, length of each bone at rest, lateral splay.
const digits = [
  [-65, -62, 23, 69, 65, -0.125],
  [-17, -69, 22.6, 46, 29, 0.02],
  [31, -65, 21.7, 40, 23, 0.12],
  [74, -48, 19, 33, 18, 0.22],
];
function hand(g, side, age, safe, lift, enter) {
  const right = side === 1;
  const t = age - (right ? 0 : 0.11);
  const reach = ease(5.65, 6.35, t);
  const arc = sin(PI * reach) * (safe ? 0.18 : 1);
  const brace = ease(6.13, 6.36, t);
  const twitch = (ease(3.7, 4.02, t) - ease(4.02, 4.25, t)) * (safe ? 0.3 : 1);
  const x =
    720 +
    side * ((right ? 295 : 308) + (right ? 281 : 268) * reach + 69 * lift);
  const y =
    (right ? 640 : 688) +
    (right ? 61 : 13) * reach -
    94 * arc +
    475 * lift +
    enter;
  const angle =
    (right ? -0.46 : -0.65) * (1 - reach) - 0.13 * reach - 0.07 * arc;
  const scale = (right ? 1 : 0.94) + 0.06 * arc - 0.08 * lift;
  g.save();
  g.translate(x, y);
  g.scale(side * scale, scale);
  g.rotate(angle);
  if (brace) pool(g, 5, -6, 113, 136, "#20140ed1");
  forearm(g, -0.19 * (1 - reach) - 0.13 * arc);
  oval(g, 0, 0, 97, 86, ink);
  const curl = (i) => {
    const start = 4.4 + 0.116 * i;
    return (
      (ease(start, start + 0.33, t) - ease(start + 0.36, start + 0.78, t)) *
      (safe ? 0.48 : 1)
    );
  };
  const thumb = curl(4) + 0.55 * brace;
  finger(
    g,
    -76,
    25,
    26,
    44 - thumb * 8,
    25 - thumb * 10,
    -1.25 - 0.18 * thumb,
    -0.92 - 0.35 * thumb,
  );
  pin(g, -102, 26, 8);
  let perch;
  for (let i = digits.length - 1; i >= 0; i--) {
    const [kx, ky, r, proximal, distal, spread] = digits[i];
    const point = right && i === 0;
    const bend = curl(i);
    const relax = point ? ease(4.4, 4.81, t) : 1;
    const base =
      proximal - (i === 0 ? 26 * relax : 0) - 10 * bend + 8 * arc - 3 * brace;
    const end =
      distal - (i === 0 ? 38 * relax : 0) - 15 * bend + 8 * arc - 4 * brace;
    const a =
      spread * (1 + 0.42 * arc - 0.23 * brace) + (point ? 0.047 * twitch : 0);
    const b = a + (point ? 0.077 * twitch : 0) + spread * (bend + 0.4 * brace);
    finger(g, kx, ky, r, base, end, a, b);
    if (point) {
      // Same two hinge transforms as the drawing, then the top of the round pad.
      const u = kx + base * sin(a) + end * sin(b);
      const v = ky - base * cos(a) - end * cos(b);
      perch = [
        x + scale * (u * cos(angle) - v * sin(angle)),
        y + scale * (u * sin(angle) + v * cos(angle) - r * 0.96),
      ];
    }
  }
  palm(g, ease(3.7, 4.45, t));
  g.restore();
  return perch;
}

// One continuous outline from shoulder to fingertips. The circular ends give
// the butterfly an exact contact point even as the index finger turns.
function paw(g, side, age, safe, lift, enter) {
  const right = side > 0;
  const t = age - (right ? 0 : 0.11);
  const reach = ease(5.65, 6.35, t);
  const arc = sin(PI * reach);
  const x = 720 + side * (226 + 350 * reach + 69 * lift);
  const y =
    587 +
    (right ? 0 : 52) * (1 - reach) +
    128 * reach -
    92 * arc +
    enter +
    475 * lift;
  const tilt = -0.36 + 0.2 * reach;
  const twitch = right
    ? (ease(3.7, 4.01, t) - ease(4.02, 4.25, t)) * (safe ? 0.24 : 1)
    : 0;
  const curl = (i) => {
    const a = t - 0.1 * i;
    return ease(4.4, 4.75, a) - ease(4.8, 5.15, a);
  };
  const relax = right ? ease(4.45, 4.9, t) : 1;
  const index = {
    x: -54 + 8 * twitch + 4 * relax,
    y: -115 - 5 * twitch + 17 * relax + 24 * curl(0),
    r: 18,
    angle: -0.18 + 0.12 * twitch,
  };
  const middle = { x: -1, y: -106 + 22 * curl(1), r: 18, angle: -0.03 };
  const outer = {
    x: 54 - 3 * curl(2),
    y: -82 + 19 * curl(2),
    r: 17,
    angle: 0.24,
  };
  const thumb = {
    x: -103 + 12 * curl(3),
    y: -16 + 12 * curl(3),
    r: 18,
    angle: -0.78,
  };
  const skin = new Path2D();
  // Join the curved sides tangent to each fingertip. All webs and the heel
  // of the hand share the same surface, including in the most curled pose.
  function pad({ x, y, r, angle }, fromX, fromY, toX, toY, webX, webY) {
    const dx = r * cos(angle),
      dy = r * sin(angle);
    skin.bezierCurveTo(fromX, fromY, x - dx - dy, y - dy + dx, x - dx, y - dy);
    skin.arc(x, y, r, PI + angle, 2 * PI + angle);
    skin.bezierCurveTo(x + dx - dy, y + dy + dx, toX, toY, webX, webY);
  }
  skin.moveTo(-28, 620);
  skin.bezierCurveTo(-32, 405, -64, 183, -58, 82);
  pad(thumb, -55, 29, -63, 1, -66, -30);
  pad(index, -68, -56, -35, -46, -26, -46);
  pad(middle, -17, -46, 13, -35, 24, -35);
  pad(outer, 35, -35, 79, 2, 65, 43);
  skin.bezierCurveTo(48, 93, 92, 286, 255, 620);
  skin.closePath();

  g.save();
  g.translate(x, y);
  g.scale(side, 1);
  g.rotate(tilt);
  // Shadow offsets and blur are in backing-store pixels. As the palm leaves
  // the knee, the contact shadow spreads and fades until the armrest catches it.
  const screen = g.getTransform();
  const scale = Math.hypot(screen.a, screen.b);
  g.save();
  g.shadowColor = `rgba(48,29,10,${0.58 - 0.46 * arc})`;
  g.shadowBlur = (10 + 28 * arc) * scale;
  g.shadowOffsetX = (5 + 7 * arc) * scale;
  g.shadowOffsetY = (7 + 31 * arc) * scale;
  paint(
    g,
    skin,
    strip(
      g,
      -4,
      -29,
      9,
      103,
      "#624628",
      "#70502a",
      "#a17427",
      "#ddaa21",
      "#f7ce2f",
      "#ffda36",
    ),
  );
  g.restore();
  g.clip(skin);
  // Two broad arcs follow the taper of the forearm. Swap their lighting on
  // the mirrored limb to keep the window on the same side of the scene.
  const light = -side;
  function flank(wristX, radius, width, lit) {
    const cx = wristX + radius;
    const band = g.createRadialGradient(cx, 75, radius, cx, 75, radius + width);
    const bright = [
      "#74401569",
      "#ffcb5524",
      "#fff5ad61",
      "#ffec8b28",
      "#ffedac00",
    ];
    const dark = [
      "#472a15b3",
      "#64370988",
      "#88551b40",
      "#ae681317",
      "#ae681300",
    ];
    g.fillStyle = stops(band, lit ? bright : dark);
    g.fillRect(-130, -150, 400, 780);
  }
  flank(-58, 1900, -105, right);
  flank(62, 623, 105, !right);
  pool(g, 29 * light, 8, 72, 94, "#ffdd8740");
  for (const [u, v] of [
    [-69, -9],
    [-26, -46],
    [24, -35],
  ]) {
    pool(g, u, v, 23, 38, "#341d10a3");
  }
  for (const finger of [thumb, index, middle, outer]) {
    g.save();
    g.translate(finger.x, finger.y);
    g.rotate(finger.angle);
    const r = finger.r;
    pool(g, -light * r, 13, 14, 58, "#321d11a8");
    pool(g, light * 5, 8, r, 48, "#ffc97e58");
    pool(g, light * 4, -10, r, 13, "#fff1bb59");
    g.restore();
  }
  g.restore();
  return [
    x + side * (index.x * cos(tilt) - index.y * sin(tilt)),
    y + index.x * sin(tilt) + index.y * cos(tilt) - index.r,
  ];
}

// Returns the moving right index fingertip in scene coordinates, before any
// viewport scaling. Outside the shot the anchor stays below the lower edge.
export function lap(g, age, safe, organic = false) {
  if (age <= 0 || age >= 9) return [855, 950];
  const appear = ease(0, 1.8, age);
  const effort = ease(6.48, 7.15, age) - 0.56 * ease(7.15, 7.55, age);
  const rise = ease(7.55, 9, age);
  const lift = safe
    ? 0.08 * ease(6.48, 7.55, age) + 0.23 * rise
    : 0.31 * effort + 0.87 * rise;
  const enter = (safe ? 65 : 470) * (1 - appear);
  g.save();
  g.lineCap = g.lineJoin = "round";
  if (safe) g.globalAlpha *= appear * (1 - rise);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(720 + side * (590 + 69 * lift), 568 + enter + 475 * lift);
    g.scale(side, 1);
    armrest(g);
    g.restore();
    g.save();
    g.translate(0, enter);
    if (organic) {
      g.translate(
        720 + side * (199 + 25 * lift),
        703 + (side < 0 ? 48 : 0) + 475 * lift,
      );
      oval(
        g,
        0,
        0,
        165,
        245,
        round(
          g,
          -48,
          -171,
          335,
          "#fff291",
          "#ffde3d",
          "#eab523",
          "#a97820",
          "#5a401a",
        ),
      );
    } else knee(g, side, ease(5.65, 6.35, age - (side === 1 ? 0 : 0.11)), lift);
    g.restore();
  }
  if (organic) {
    // The GLB is one connected surface, not an articulated first-person rig.
    // Match its cream belly and dark four-digit pads in the seated insert.
    const y = 1050 + enter + 458 * lift + 3 * cos(age * 2);
    oval(
      g,
      720,
      y,
      453,
      360,
      round(g, 650, y - 300, 466, "#ffe998", "#f5c62b", "#dea124", "#987026"),
    );
    oval(
      g,
      720,
      y + 24,
      403,
      353,
      round(g, 655, y - 289, 420, "#fffae4", "#f6e9c7", "#ccbd9b", "#91876a"),
    );
    paw(g, -1, age, safe, lift, enter);
    const perch = paw(g, 1, age, safe, lift, enter);
    g.restore();
    return perch;
  }
  hand(g, -1, age, safe, lift, enter);
  const perch = hand(g, 1, age, safe, lift, enter);
  g.restore();
  return perch;
}
