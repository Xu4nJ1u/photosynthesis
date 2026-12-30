// 新生 · 坐标原点在掌心。所有硬件沿各自的关节局部轴绘制。
const drawPalm = (() => {
  const paths = new Map();
  let wings;
  function path(d) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    return paths.get(d);
  }
  function paint(d, fill, edge, width = 1) {
    const p = path(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (edge) {
      g.lineWidth = width;
      g.strokeStyle = edge;
      g.stroke(p);
    }
  }
  function ramp(x, y, u, v, ...colors) {
    const grad = g.createLinearGradient(x, y, u, v);
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
    return grad;
  }
  function oval(x, y, rx, ry, color) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, T);
    g.fillStyle = color;
    g.fill(p);
  }
  const oil = "#18272a",
    rim = "#fff3c9",
    recess = "#111c20";
  const steel = (r) =>
    ramp(
      -r,
      0,
      r,
      0,
      "#131e21",
      "#435154",
      "#212f33",
      "#65706a",
      "#162328",
      "#84765c",
    );
  const brass = (r) =>
    ramp(-r, 0, r, 0, "#543927", "#ad703a", "#ebc37b", "#85502c", "#ffe3a1");
  const glaze = (r) =>
    ramp(
      -r,
      2,
      r,
      -2,
      "#54574c",
      "#a69d83",
      "#c8bca0",
      "#e5d6b4",
      "#ffecc1",
      "#94876b",
    );
  function pivot(x, y, r) {
    g.save();
    g.translate(x, y);
    g.scale(r, r);
    oval(0, 0.09, 1.1, 1.08, "#37281375");
    oval(0, 0, 1, 1, steel(1));
    oval(0, 0, 0.78, 0.78, recess);
    oval(0, -0.03, 0.64, 0.64, brass(0.65));
    oval(0, -0.03, 0.4, 0.4, "#76502e");
    paint("M-.28 .12L.28 -.18", null, oil, 0.14);
    g.restore();
  }

  function wrist() {
    g.save();
    g.translate(7, 103);
    g.rotate(-0.145);
    paint(
      "M-54 0Q-51 66 -72 114L-90 685H90L69 116Q47 50 50 0Z",
      steel(75),
      recess,
      3,
    );
    // 腕内两组张索和一对活塞，在护甲的开口里露出。
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      paint("M23 0Q22 69 43 128M35 1Q29 71 52 121", null, recess, 8);
      paint("M23 0Q22 69 43 128M35 1Q29 71 52 121", null, "#ab743d", 3);
      paint(
        "M44 9L53 10L63 89L46 91Z",
        ramp(45, 0, 57, 0, oil, "#b7b69c", "#424542"),
        oil,
      );
      g.restore();
    }
    paint(
      "M-55 12Q-65 2 -59 -33L57 -33Q63 3 52 14Q0 35 -55 12Z",
      steel(60),
      oil,
      2,
    );
    paint("M-55 10Q-4 30 53 12", null, brass(54), 3.5);
    paint("M-54 14Q-4 35 52 16", null, "#080f11", 2);
    paint(
      "M-64 61L-46 49Q0 71 47 48L62 58L70 90Q1 123 -71 90Z",
      steel(72),
      recess,
      2,
    );
    paint("M-63 67Q-3 94 64 66", null, brass(65), 6);
    paint("M-65 74Q0 102 65 73", null, "#c68e50", 1);
    const cuff = "M-68 86Q-8 114 67 85L79 156L96 685H-98L-83 175Z";
    paint(cuff, glaze(80), oil, 2);
    g.clip(path(cuff));
    paint("M-66 88Q1 119 65 88M65 92L76 158", null, rim, 2);
    paint("M-61 93L-48 137L-23 168L-29 685H-99L-84 173L-69 88Z", "#14272859");
    paint(
      "M-52 97L-39 136L-13 167L-21 685M55 95L43 136L32 149L43 685",
      null,
      "#524e40",
      2.2,
    );
    paint(
      "M-88 251L82 235L100 685H-98Z",
      ramp(0, 245, 0, 565, "#12262800", "#0b1d21e0"),
    );
    paint(
      "M-82 142L84 142L100 685H-99Z",
      ramp(0, 142, 0, 249, "#10262700", "#09202468"),
    );
    pivot(-33, 115, 5);
    pivot(39, 111, 5);
    g.restore();
  }

  // 每节指骨底部为转轴，末端的暗色铰链由下一节的陶瓷壳压住。
  function bone(radius, length, tip, bend) {
    g.rotate(bend);
    g.save();
    g.scale(radius / 20, length / 40);
    paint(
      "M-16 5L-17 -28Q-13 -42 0 -41Q17 -40 17 -29L16 6Z",
      steel(17),
      oil,
      2,
    );
    paint("M-16 0Q0 6 16 0M-15 5Q0 10 15 5", null, recess, 2);
    paint("M-13 1Q1 6 14 1", null, brass(14), 1.4);
    const shell = tip
      ? "M-17 -5L-17 -20Q-16 -39 -1 -40Q14 -41 17 -25L18 -9L13 -4Q-2 0 -17 -5Z"
      : "M-19 -7L-18 -29L-14 -36Q-2 -40 15 -36L19 -30L19 -9L13 -5Q-3 0 -19 -7Z";
    paint(shell, glaze(19), "#443d31", 1.25);
    paint(shell, ramp(0, -39, 0, -3, "#ffeeb55e", "#ffc16300", "#3b271749"));
    paint("M-17 -9L-15 -26L-11 -31L-10 -13L-4 -5Z", "#292d2a3d");
    paint(
      tip
        ? "M-12 -32Q-5 -43 7 -37Q16 -33 16 -22"
        : "M-12 -36Q-1 -39 14 -35L18 -29L18 -17",
      null,
      rim,
      1.6,
    );
    paint("M-16 -10Q-5 -4 14 -9", null, "#fff2c983", 0.9);
    if (tip) {
      paint(
        "M-10 -18Q-10 -33 0 -33Q11 -33 11 -20L7 -13Q-1 -9 -9 -14Z",
        "#774e2224",
        "#8b734955",
        0.8,
      );
      paint("M-6 -25Q0 -28 7 -25M-6 -21Q0 -24 7 -21", null, "#745f4344", 0.85);
    } else {
      pivot(-11, -15, 3.3);
      paint("M10 -29L10 -19L7 -16", null, "#76694b8c", 1.2);
    }
    g.restore();
    g.translate(0, -length);
  }
  function fingers(flex) {
    // 从小指画到食指。食指末端的位置同时决定落蝶的锚点。
    const digits = [
      [77, -43, 0.34, 17, 89],
      [27, -55, 0.14, 20, 108],
      [-26, -58, -0.025, 21, 119],
      [-77, -50, -0.19, 20, 112],
    ];
    let perch;
    digits.forEach(([x, y, a, r, len], i) => {
      const k = flex(i * 0.075),
        angle = a + (0.12 - i * 0.066) * k;
      const l = len * (1 - 0.094 * k),
        b = (1.5 - i) * (0.028 + 0.042 * k);
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      bone(r * 1.1, l * 0.41, false, 0);
      bone(r, l * 0.3, false, b);
      bone(r * 0.89, l * 0.29, true, b);
      if (i === 3) {
        const reach = (f) =>
          l * (0.41 * f(angle) + 0.3 * f(angle + b) + 0.29 * f(angle + b * 2));
        perch = [x + reach(sin), y - reach(cos)];
      }
      g.restore();
    });
    return perch;
  }
  function palm() {
    const shell =
      "M-111 -36Q-112 -67 -87 -73Q-31 -84 55 -77Q101 -76 107 -49Q120 3 99 51L65 92Q54 109 23 111L-28 109Q-54 107 -72 90L-104 48Z";
    paint(
      "M-114 -40Q-107 -77 -81 -77Q-6 -89 76 -78Q108 -74 112 -44Q127 11 98 63L60 106Q38 124 -28 116Q-76 104 -108 50Z",
      steel(116),
      recess,
      2,
    );
    paint(shell, glaze(113), "#654d30", 2);
    g.save();
    g.clip(path(shell));
    const sun = g.createRadialGradient(24, -49, 4, 9, -22, 140);
    sun.addColorStop(0, "#fff6d4");
    sun.addColorStop(0.56, "#f5e3bfe8");
    sun.addColorStop(0.84, "#af99735a");
    sun.addColorStop(1, "#0b25289c");
    paint(shell, sun);
    // 掌缘分片，中央留给实物投影。
    paint("M-110 -5Q-88 29 -61 40Q-45 53 -40 81L-14 110H-100Z", "#534b392e");
    paint("M110 -37Q106 17 73 42L62 78L35 111H114Z", "#4037233a");
    const seams =
      "M-111 -4Q-92 24 -61 40Q-45 53 -40 81L-16 111M111 -38Q106 17 73 42L62 78L35 111M-103 -68Q-43 -79 51 -72L80 -69L109 -47";
    g.save();
    g.translate(1, 1.6);
    paint(seams, null, "#fff1beaa", 1.8);
    g.restore();
    paint(seams, null, "#5b4c39ab", 1.6);
    paint(
      "M-41 92L-28 87Q1 93 35 87L46 93L35 108H-32Z",
      steel(44),
      "#5f5037",
      1.5,
    );
    paint("M-27 94Q-1 99 32 94", null, brass(32), 2.6);
    for (let i = -2; i <= 2; i++)
      oval(i * 8, 103 - i * i * 0.45, 2.3, 1.6, recess);
    // 固定的氧化斑点与划痕随手移动，避免逐帧噪点闪烁。
    let seed = 716;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 250; i++) {
      const x = rnd() * 230 - 115,
        y = rnd() * 196 - 82;
      const s = hypot(x, y) > 90 ? 1 : 0.36;
      g.fillStyle = i % 3 ? "#51391f42" : "#fffbe398";
      g.fillRect(x, y, (0.5 + rnd() * 1.8) * s, 0.45 + rnd() * s);
    }
    paint(
      "M-97 -27L-84 -33M-95 -25L-91 -27M74 18L86 10M28 71L50 61M-70 11L-51 5",
      null,
      "#6947234a",
      0.78,
    );
    paint("M-69 12L-51 6M74 19L85 11M28 72L38 67", null, "#fffce495", 0.7);
    g.restore();
    paint(
      "M-96 -69Q-51 -84 55 -77Q101 -76 107 -49L111 -21",
      null,
      "#fff4c8dc",
      2.1,
    );
    pivot(-101, -49, 4);
    pivot(98, -45, 4.5);
    pivot(79, 51, 5.5);
    pivot(-55, 80, 4);
  }
  function thumb(k) {
    g.save();
    g.translate(-85, 47);
    g.rotate(-0.84 + k * 0.16);
    oval(0, 0, 34, 44, steel(34));
    bone(27, 64, false, 0);
    bone(23, 50, true, 0.29 + k * 0.16);
    g.restore();
    paint(
      "M-116 30Q-90 2 -70 37L-51 78L-57 99Q-95 83 -116 58Z",
      glaze(121),
      "#54472f",
      1.7,
    );
    paint("M-114 30Q-90 4 -70 37L-56 66", null, "#fff0bdba", 1.8);
    pivot(-93, 45, 14);
    pivot(-68, 79, 4);
  }
  function shadow(lift) {
    if (lift >= 1) return;
    if (!wings) {
      wings = new Path2D();
      shape(7).forEach(([x, y], i) =>
        i ? wings.lineTo(x * 100, y * 100) : wings.moveTo(x * 100, y * 100),
      );
      wings.closePath();
    }
    g.save();
    g.translate(6 * lift, -17 * lift);
    g.scale(1 - 0.28 * lift, 1 - 0.08 * lift);
    // 使用局部坐标采样半影，避免设备像素比改变阴影的软硬。
    g.globalAlpha *= 1 - lift;
    g.fillStyle = "#22232910";
    for (let i = 0; i < 17; i++) {
      const r = Math.sqrt(i / 16) * (2.15 + 6 * lift),
        a = i * 2.4;
      g.save();
      g.translate(cos(a) * r, sin(a) * r);
      g.fill(wings);
      g.restore();
    }
    g.fillStyle = "#181f2929";
    g.fill(wings);
    g.restore();
  }
  return function drawPalm(t, release) {
    if (release >= 3.5) return;
    const still = reduced(),
      phase = (start, span) => ease(clamp((release - start) / span));
    const flex = (delay) =>
      still ? 0 : phase(delay, 0.46) - 0.7 * phase(0.56 + delay, 0.64);
    const lower = phase(1.18, 2.32),
      fly = phase(0.48, 2.28),
      flap = phase(0.31, 0.36);
    g.save();
    g.lineJoin = g.lineCap = "round";
    g.globalCompositeOperation = "source-over";
    g.save();
    g.globalAlpha *= 1 - phase(still ? 1.3 : 2.55, still ? 1.15 : 0.92);
    if (!still) {
      g.translate(58 * lower, 690 * lower);
      g.rotate(0.17 * lower);
    }
    wrist();
    const [x, y] = fingers(flex);
    palm();
    thumb(flex(0.1));
    if (release >= 0) shadow(phase(0.49, 0.53));
    else {
      g.globalAlpha *= attention();
      shadow(0);
    }
    g.restore();
    if (fly < 1) {
      const beat = still ? 1 : 0.965 + 0.035 * cos(2.8 * t);
      const spread = still
        ? 1
        : beat + flap * (0.6 + 0.39 * cos(release * 32) - beat);
      const dx = still ? 0 : 335 * fly + 42 * sin(T * fly);
      const dy = still ? 0 : -365 * fly - 24 * sin(3 * PI * fly);
      g.globalAlpha *= 1 - (still ? phase(0.48, 0.75) : phase(1.95, 0.8));
      drawButterfly(
        g,
        x + dx,
        y - 5 + dy,
        30 - 18 * fly,
        spread,
        0.12 + (still ? 0 : 0.41 * sin(PI * fly)),
      );
    }
    g.restore();
  };
})();
