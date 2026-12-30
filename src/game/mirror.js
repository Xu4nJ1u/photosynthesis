function createMirror(priorMask) {
  const s = Math.min(h / 800, w / 550),
    cx = w / 2,
    cy = h * 0.45 - 80 * s;
  const rim = Math.min(w, h) * 0.037,
    W = Math.min(w - 2 * rim, h * 1.53),
    H = h - 2 * rim;
  const left = cx - W / 2,
    corner = Math.min(W, H) * 0.12,
    brush = Math.min(W, H) * 0.122;
  const black = "#0a1314",
    gold = "#ffd687",
    bone = "#fff2cf",
    seam = "#393b34";
  const shapes = Array.from({ length: 8 }, (_, i) => shape(i));
  let seed = 3579,
    previous,
    clean = 0,
    fog,
    clearedByLight = 0;
  const depth = Math.max(620, (h - cy) / s + 60);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function canvas(a, b) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(a);
    c.height = Math.ceil(b);
    return c.getContext("2d");
  }
  function ramp(q, colors) {
    colors.forEach((color, i) =>
      q.addColorStop(i / (colors.length - 1), color),
    );
    return q;
  }
  const lin = (x, y, u, v, ...c) => ramp(g.createLinearGradient(x, y, u, v), c);
  const glow = (x, y, r, ...c) =>
    ramp(g.createRadialGradient(x, y, 0, x, y, r), c);
  const enamel = (x, y, r) =>
    glow(x, y, r, "#fff9df", "#e9dcbc", "#b6af98", "#726f60", "#343e3b");
  const steel = (x, y, u, v) =>
    lin(
      x,
      y,
      u,
      v,
      "#152122",
      "#938267",
      "#424740",
      "#192323",
      "#615b4d",
      "#0c1617",
    );
  function paint(p, fill, edge, d = 1) {
    if (typeof p === "string") p = new Path2D(p);
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (edge) {
      g.lineWidth = d;
      g.strokeStyle = edge;
      g.stroke(p);
    }
    return p;
  }
  function oval(x, y, a, b, ...style) {
    const p = new Path2D();
    p.ellipse(x, y, a, b, 0, 0, T);
    return paint(p, ...style);
  }
  const disc = (x, y, r, ...style) => oval(x, y, r, r, ...style);
  function bolt(x, y, r) {
    disc(x, y, r, black, "#ffebbc72", 1);
    disc(x, y, r * 0.69, steel(x - r, y - r, x + r, y + r));
    paint(
      `M${x - r * 0.4} ${y + r * 0.25}l${r * 0.8} ${-r * 0.5}`,
      null,
      black,
      r * 0.3,
    );
  }
  // The original traces follow the proportions of the parts they now occupy.
  function trace(n, x, y, a, b, color, d = 2, fill = null) {
    const p = new Path2D(),
      pts = shapes[n];
    pts.forEach(([u, v], i) =>
      p[i ? "lineTo" : "moveTo"](x + a * u, y + b * v),
    );
    paint(p, fill, "#10191bca", d + 3);
    paint(p, null, color, d);
  }
  function eye(open) {
    disc(0, 0, 101, steel(-64, -90, 62, 94), black, 5);
    disc(0, 0, 93, glow(0, 0, 96, black, "#27312f", "#070e10"), "#d5b37b", 1.4);
    for (let i = 0; i < 64; i++) {
      g.rotate(T / 64);
      if (i % 8 === 0) bolt(0, 86, 3.6);
      else paint(`M0 91v-${i % 4 ? 3 : 7}`, null, "#d9c69d64", 1.2);
    }
    disc(0, 0, 78, "#070e11", "#60523b", 3);
    const r = 68 * open;
    for (let i = 0; i < 8; i++) {
      g.rotate(T / 8);
      paint(
        `M0 ${-r} Q-30 ${-r - 2} -52 -55 A76 76 0 0 1 2 -76 Q-22 -63 ${r * 0.707} ${-r * 0.707}Z`,
        lin(-40, -61, 0, -r, "#38413d", "#122023"),
        "#566058",
        0.8,
      );
    }
    if (r < 1) return;
    g.save();
    g.clip(
      disc(
        0,
        0,
        r,
        glow(-6, -7, 79, "#221e13", "#413019", "#ac6823", "#ffe398", "#692e11"),
      ),
    );
    for (let i = 0; i < 96; i++) {
      g.rotate(T / 96);
      paint(
        `M0 31L3 ${57 + 6 * sin(i * 37)}`,
        null,
        i % 3 ? "#4e1a0e8a" : "#ffee9699",
        1.1,
      );
    }
    trace(0, 0, 0, 59, 59, gold, 2.8);
    disc(
      0,
      0,
      36,
      glow(8, 28, 53, "#364743", "#0d1719", "#030909"),
      "#ffc761",
      2,
    );
    disc(0, 0, 27, null, "#080e10", 4);
    for (let i = 0; i < 8; i++) {
      const a = Math.atan2(shapes[0][0][1], shapes[0][0][0]) + (i * T) / 8;
      disc(59 * cos(a), 59 * sin(a), 3.9, "#fffad6", "#e89937", 1.2);
    }
    paint(
      "M-58 -13Q-29 -74 34 -42Q-5 -45 -38 -4Z",
      lin(-36, -50, -21, -6, "#ffffe5ac", "#ffe6b40a"),
    );
    disc(-23, -23, 6, bone);
    disc(-12, -28, 2.5, bone);
    oval(26, 30, 10, 3, "#ffc86688");
    g.restore();
    disc(0, 0, r, null, "#170f09", 2);
    disc(
      0,
      0,
      126,
      glow(
        0,
        0,
        126,
        "#ff9e2400",
        `rgba(255,172,53,${0.21 * open})`,
        "#f99d1700",
      ),
    );
  }
  function head(open, tilt) {
    g.save();
    g.translate(0, tilt * 6);
    g.rotate(-0.07 + 0.097 * tilt);
    for (const k of [-1, 1]) {
      g.save();
      g.scale(k, 1);
      oval(138, 0, 29, 58, steel(120, -41, 165, 22), black, 4);
      oval(154, -3, 13, 39, steel(144, 0, 169, 0), "#c4a57b", 2);
      paint("M134 -17Q155 -153 80 -119", null, black, 12);
      paint("M134 -17Q155 -153 80 -119", null, "#a86a3b", 4);
      g.restore();
    }
    const shell = paint(
      "M0 -155C107 -155 155 -93 146 -2Q143 65 101 112Q76 145 0 146Q-76 145 -101 112Q-143 65 -146 -2C-155 -93 -107 -155 0 -155Z",
      enamel(-94, -113, 303),
      lin(-112, -110, 70, 116, bone, "#91826a", black),
      4,
    );
    paint("M-143 -32Q-120 -159 38 -148Q-88 -169 -132 -74Z", "#fff9d8ae");
    g.save();
    g.clip(shell);
    paint(
      "M-156 18L-116 35Q-93 93 -54 108L-47 155H47L54 108Q93 93 116 35L156 18",
      lin(-126, 0, 125, 0, "#b09d7c", "#524d40", "#1d2a29", "#514e43"),
      seam,
      3,
    );
    for (const k of [-1, 1]) {
      g.save();
      g.scale(k, 1);
      paint(
        "M85 -141L74 -99L106 -60L145 -69 M106 62L129 77",
        null,
        "#403b32b5",
        1.6,
      );
      bolt(124, -22, 4.2);
      bolt(72, 105, 4);
      paint("M101 76L116 53L125 50M99 84L115 62", null, "#0e1a1b", 3);
      g.restore();
    }
    paint(
      "M-133 -59l13 8 3 11 6 3M-128 -55l-6 11M-78 -118l11 -4",
      null,
      "#896849aa",
      1.4,
    );
    g.restore();
    trace(2, 0, -127, 13, 13, "#f4cf87", 1.8, "#243331");
    disc(0, -127, 3, bone);
    trace(1, 0, 121, 39, 11, "#ffce73", 2.6);
    eye(open);
    g.restore();
  }
  function body(power) {
    paint(
      `M-193 ${depth}L-222 271Q-214 198 -77 189L77 189Q214 198 222 271L193 ${depth}Z`,
      steel(-180, 170, 180, 400),
      black,
      6,
    );
    for (const k of [-1, 1]) {
      g.save();
      g.scale(k, 1);
      paint("M54 109Q20 207 159 228", null, black, 19);
      paint("M54 109Q20 207 159 228", null, "#9c6138", 6);
      disc(184, 265, 71, steel(139, 190, 210, 310), black, 7);
      paint(
        `M152 286L127 ${depth}H259L246 302Z`,
        enamel(156, 300, 210),
        black,
        5,
      );
      paint(
        "M121 218Q163 157 224 202Q268 233 260 310Q207 257 136 288Z",
        enamel(k < 0 ? 223 : 117, 185, 154),
        black,
        4,
      );
      g.save();
      g.translate(198, 236);
      g.rotate(0.42);
      trace(4, 0, 0, 38, 28, "#c6ad76", 2, "#344a3c");
      g.restore();
      bolt(243, 274, 5);
      paint(
        "M38 195Q95 187 165 230L128 412L89 466L67 335L88 277L33 253Z",
        enamel(k < 0 ? 137 : 34, 196, 222),
        black,
        4,
      );
      paint("M151 254L119 394L98 423", null, "#4a4b3c", 2);
      bolt(136, 246, 4);
      g.restore();
    }
    for (let i = 0; i < 6; i++)
      oval(0, 190 - i * 12, 58, 16, steel(-58, 0, 58, 0), black, 3);
    oval(0, 213, 81, 23, steel(-77, 0, 79, 0), black, 5);
    trace(5, 0, 214, 38, 14, gold, 2.2);
    trace(3, 0, 241, 86, 14, "#d6984d", 2.5);
    disc(0, 331, 83, steel(-61, 263, 65, 415), black, 4);
    disc(
      0,
      331,
      71,
      glow(0, 331, 70, "#694a23", "#2e2e21", black),
      "#bc9858",
      2,
    );
    trace(7, 0, 331, 54, 48, gold, 3, "#b37b303f");
    disc(
      0,
      331,
      102,
      glow(0, 331, 102, `rgba(255,188,74,${0.24 + 0.29 * power})`, "#ff9d1500"),
    );
    oval(0, 331, 3, 13, bone);
  }
  function hand(up) {
    if (!up) return;
    g.save();
    g.translate(183 + 21 * (1 - up), 223 + depth * (1 - up));
    g.rotate(0.37 - 0.31 * up);
    paint(`M-33 5L-51 ${depth}H70L31 4Z`, steel(-50, 0, 55, 0), black, 5);
    paint(
      `M-37 75L-52 ${depth}H70L44 71Q4 95 -37 75Z`,
      enamel(-40, 73, 176),
      black,
      4,
    );
    function finger(x, y, a, l, r) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      for (let i = 0; i < 3; i++) {
        g.rotate((1 - up) * 0.21 + 0.018);
        const d = l * [0.4, 0.32, 0.28][i];
        disc(0, 0, r, steel(-r, 0, r, 0), black, 2);
        const p = new Path2D();
        p.roundRect(-r, -d, r * 2, d - 2, r * 0.72);
        paint(p, lin(-r, 0, r, 0, bone, "#b9af96", "#514e44"), black, 2.5);
        paint(`M${-r * 0.52} ${-d * 0.42}h${r}`, null, "#564d3d", 1.5);
        g.translate(0, -d);
        r *= 0.91;
      }
      g.restore();
    }
    finger(-33, -77, -0.18, 89, 11);
    finger(-9, -82, -0.054, 100, 11);
    finger(15, -80, 0.07, 90, 10.5);
    finger(36, -71, 0.23, 69, 9);
    finger(-33, -20, -0.79, 72, 13);
    disc(0, 24, 34, steel(-32, 0, 35, 0), black, 4);
    paint(
      "M-27 12Q-59 -28 -47 -76Q-18 -93 45 -74Q55 -29 27 10Z",
      enamel(-41, -80, 114),
      black,
      4,
    );
    paint("M-43 -55L-21 -42L-14 -13L15 -14L31 -58", null, "#393d32", 2);
    disc(0, 24, 25, black, "#b69456", 2);
    trace(6, 0, 24, 19, 19, gold, 2.3);
    g.restore();
  }
  function frame(d) {
    const p = new Path2D();
    p.roundRect(left - d, rim - d, W + 2 * d, H + 2 * d, corner + d);
    return p;
  }
  // Freeze a defocused reflection under the grime. The glass stays still while fingers move.
  const scale = Math.min(1.5, 1500 / Math.max(W, H));
  function tarnish() {
    fog = canvas(W * scale, H * scale);
    const blurred = canvas(Math.max(2, W / 11), Math.max(2, H / 11));
    // Sample the room before the moving frame is fully on screen. Never bake a
    // partial screen crop into the dust or let repeated resizes erase more of it.
    blurred.save();
    blurred.translate(blurred.canvas.width / 2, blurred.canvas.height / 2);
    const k =
      Math.max(blurred.canvas.width / 1440, blurred.canvas.height / 900) * 1.13;
    blurred.scale(-k, k);
    blurred.drawImage(vision.color, -720, -450);
    blurred.restore();
    const shade = blurred.createRadialGradient(
      blurred.canvas.width / 2,
      blurred.canvas.height * 0.35,
      0,
      blurred.canvas.width / 2,
      blurred.canvas.height * 0.35,
      blurred.canvas.height * 0.24,
    );
    shade.addColorStop(0, "#39392b");
    shade.addColorStop(0.38, "#453a30");
    shade.addColorStop(0.82, "#c7bc9a");
    shade.addColorStop(1, "#c7bc9a00");
    blurred.fillStyle = shade;
    blurred.fillRect(0, 0, blurred.canvas.width, blurred.canvas.height);
    fog.scale(scale, scale);
    fog.drawImage(blurred.canvas, 0, 0, W, H);
    fog.fillStyle = ramp(fog.createLinearGradient(0, 0, W, H), [
      "#beb28edf",
      "#706e5dde",
      "#24302ef0",
    ]);
    fog.fillRect(0, 0, W, H);
    for (const size of [13, 47, 174, Math.max(W, H) * scale]) {
      const grain = canvas(
          (size * W) / Math.max(W, H),
          (size * H) / Math.max(W, H),
        ),
        { width, height } = grain.canvas;
      const image = grain.createImageData(width, height),
        data = image.data;
      for (let i = 0; i < data.length; i += 4) {
        const v = rnd();
        data[i] = v > 0.5 ? 255 : 18;
        data[i + 1] = v > 0.5 ? 233 : 30;
        data[i + 2] = v > 0.5 ? 192 : 29;
        data[i + 3] = abs(v - 0.5) * (size < 175 ? 40 : 70);
      }
      grain.putImageData(image, 0, 0);
      fog.drawImage(grain.canvas, 0, 0, W, H);
    }
    for (let i = 0; i < 5700; i++) {
      const x = rnd() * W,
        y = rnd() * H,
        d = 0.4 + 2 * rnd() ** 6;
      fog.fillStyle = i % 3 ? "#ffe8b743" : "#2b231944";
      fog.fillRect(x, y, d, d);
      if (i < 100) {
        fog.beginPath();
        fog.arc(x, y, W * (0.08 + rnd() * 0.32), i, i + rnd() * 0.72);
        fog.strokeStyle = "#ffe7b612";
        fog.lineWidth = rnd() * 1.6;
        fog.stroke();
      }
    }
    fog.globalCompositeOperation = "destination-out";
    fog.lineCap = "round";
    for (let i = 0; i < 13; i++) {
      const y = cy - rim + brush * (0.12 + rnd() * 0.29);
      fog.beginPath();
      fog.moveTo(W * 0.5 - brush * (1.2 + rnd() * 0.55), y);
      fog.quadraticCurveTo(
        W * 0.5 - brush * 0.7,
        y - brush * 0.49,
        W * 0.5 + brush * rnd() * 0.51,
        y - brush * 0.57,
      );
      fog.strokeStyle = "#0003";
      fog.lineWidth = brush * (0.01 + rnd() * 0.08);
      fog.stroke();
    }
    dirty = true;
    hintArea = progress();
    clean = 0;
    if (priorMask) {
      fog.globalCompositeOperation = "copy";
      fog.drawImage(priorMask, 0, 0, W, H);
      fog.globalCompositeOperation = "destination-out";
      dirty = true;
      priorMask = null;
    }
  }
  const stamp = canvas(160, 160);
  stamp.fillStyle = ramp(stamp.createRadialGradient(80, 80, 44, 80, 80, 80), [
    "#000",
    "#0009",
    "#0000",
  ]);
  stamp.fillRect(0, 0, 160, 160);
  const meter = canvas((150 * W) / Math.max(W, H), (150 * H) / Math.max(W, H));
  let dirty = false,
    hintArea = 0;
  function progress() {
    if (!dirty) return clean + (1 - clean) * clearedByLight;
    const { width, height } = meter.canvas;
    meter.clearRect(0, 0, width, height);
    meter.drawImage(fog.canvas, 0, 0, width, height);
    const pixels = meter.getImageData(0, 0, width, height).data;
    let total = 0,
      cleared = 0;
    for (let i = 0; i < width * height; i++) {
      const x = abs((((i % width) + 0.5) / width - 0.5) * W),
        y = abs(((Math.floor(i / width) + 0.5) / height - 0.5) * H);
      if (
        hypot(
          Math.max(0, x - W / 2 + corner),
          Math.max(0, y - H / 2 + corner),
        ) > corner
      )
        continue;
      total++;
      cleared += 255 - pixels[4 * i + 3];
    }
    dirty = false;
    clean = clamp((cleared / (255 * total) - hintArea) / (1 - hintArea));
    return clean + (1 - clean) * clearedByLight;
  }
  function wipe(x, y) {
    if (!fog) draw(0, -1);
    const [u, v] = previous || [x, y],
      steps = Math.max(1, Math.ceil(hypot(x - u, y - v) / (brush * 0.16)));
    for (let i = 1; i <= steps; i++)
      fog.drawImage(
        stamp.canvas,
        u + ((x - u) * i) / steps - left - brush,
        v + ((y - v) * i) / steps - rim - brush,
        2 * brush,
        2 * brush,
      );
    previous = [x, y];
    dirty = true;
  }
  // Silvering flaws and fine grain stay on the glass after the loose dust is gone.
  const patina = canvas(360, 360),
    film = patina.createImageData(360, 360);
  for (let i = 0; i < film.data.length; i += 4) {
    const value = rnd() > 0.5 ? 255 : 0;
    film.data[i] = film.data[i + 1] = film.data[i + 2] = value;
    film.data[i + 3] = rnd() * 17;
  }
  patina.putImageData(film, 0, 0);
  const flecks = Array.from({ length: 420 }, () => [rnd(), rnd(), rnd()]);
  function glass(e, still) {
    g.fillStyle = g.createPattern(patina.canvas, "repeat");
    g.fillRect(left, rim, W, H);
    g.save();
    g.translate(left, rim);
    g.scale(W, H);
    paint("M.02 0H.27L.62 1H.51Z", "#fff4ca08");
    paint("M.28 0H.305L.645 1H.628Z", "#fff5d405");
    paint("M.68 0H.76L1 .62V.74Z", "#fff7dc05");
    g.restore();
    for (const [a, b, c] of flecks) {
      const x = left + a * W,
        y = rim + b * H;
      if (a < 0.05 || b < 0.06 || a > 0.95 || b > 0.94) {
        g.fillStyle = c < 0.6 ? "#161c19aa" : "#fff6c780";
        g.fillRect(x, y, 0.5 + c * 2, c * 3);
      } else if (!still && e > 0 && e < 3 && c > 0.61) {
        const k = clamp((e - b * 0.54) / 2.42);
        g.globalAlpha = 0.62 * sin(k * PI);
        disc(x + k * 33 * sin(c * 19), y - k * (40 + 63 * c), c * 1.6, bone);
      }
    }
    g.globalAlpha = 1;
  }
  // A tiny status diode on the left frame rail only wakes after the ending.
  const lampX = left - rim * 0.5,
    lampY = rim + H * 0.32;
  function signalLamp(signalAge) {
    if (signalAge === null || signalAge < 5.5) return;
    const fade = ease((signalAge - 5.5) / 1.2);
    const value = morsePower(deskCode, signalAge - 6.7) * fade;
    g.save();
    disc(lampX, lampY, 5.4, "#101716", "#8d7f5c66", 1);
    disc(
      lampX,
      lampY,
      2.5,
      `rgba(255,226,164,${0.32 + 0.68 * value})`,
    );
    if (value > 0.01 || reduced()) {
      g.globalCompositeOperation = "lighter";
      light("gray", lampX, lampY, 20, reduced() ? 0.18 * fade : 0.75 * value);
    }
    g.restore();
  }
  function draw(t, ending, approach = 1, signalAge = null) {
    const e = Math.max(0, Math.min(5, ending)),
      still = reduced(),
      up = ease((e - 1.03) / 1.67);
    const blink = ease((e - 2.94) / 0.43) - ease((e - 3.72) / 0.74);
    g.save();
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.lineCap = "round";
    g.lineJoin = "round";
    if (approach < 1) {
      // Telescopic rails and pivots carry the mirror up from the workbench.
      for (const side of [-1, 1]) {
        const x = cx + side * W * 0.41;
        g.fillStyle = steel(x - 38, 0, x + 38, 0);
        g.fillRect(x - 38, h - 2 * rim, 76, h * 5);
        g.fillStyle = "#151c19";
        g.fillRect(x - 28, h - rim, 56, h * 5);
        g.fillStyle = steel(x - 19, 0, x + 19, 0);
        g.fillRect(x - 19, h - rim, 38, h * 5);
        disc(x, h - rim, 57, steel(x - 26, h - 18, x + 24, h + 19), black, 5);
        bolt(x, h - rim, 24);
      }
      g.shadowColor = "#020908cc";
      g.shadowBlur = 34;
      g.shadowOffsetY = 12;
      paint(frame(rim * 0.76), black);
      g.shadowColor = "transparent";
      g.shadowBlur = g.shadowOffsetY = 0;
    }
    if (approach > 0.72) {
      g.globalAlpha = ease((approach - 0.72) / 0.28);
      g.fillStyle = lin(0, 0, w, h, "#33372d", black, "#040a0b");
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
    paint(frame(rim * 0.58), steel(0, 0, w, h), "#060c0d", rim * 0.21);
    paint(
      frame(rim * 0.41),
      black,
      lin(0, 0, w, h, bone, "#866342", "#182222", "#b78e61"),
      rim * 0.14,
    );
    paint(frame(rim * 0.15), "#232e29", "#736b50", rim * 0.07);
    g.clip(frame(0));
    const room = vision.color;
    if (room && room.width) {
      const k = Math.max(W / room.width, H / room.height) * 1.13;
      g.save();
      g.translate(cx, h / 2);
      g.scale(-k, k);
      g.globalAlpha = 0.67;
      g.drawImage(room, -room.width / 2, -room.height / 2);
      g.restore();
    }
    g.fillStyle = lin(0, 0, w, h, "#e9c58b32", "#17242044", "#091317b8");
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    body(up);
    head(1 - blink, still ? 0 : up - 0.68 * ease((e - 3.75) / 1.17));
    hand(still ? ease((e - 1.7) / 0.75) : up);
    g.restore();
    if (!fog) tarnish();
    clearedByLight = ease(e / 2.1);
    if (e < 2.1) {
      g.globalAlpha = 1 - clearedByLight;
      g.drawImage(fog.canvas, left, rim, W, H);
      g.globalAlpha = 1;
    }
    glass(e, still);
    g.fillStyle = lin(
      left,
      0,
      left + W,
      H * 0.55,
      "#ffecba31",
      "#fff5ce05",
      "#fff6cd12",
      "#ffe5a400",
      "#101c1c4f",
    );
    g.fillRect(0, 0, w, h);
    g.fillStyle = lin(0, h * 0.68, 0, h, "#06101200", "#06101255", "#03090bf5");
    g.fillRect(0, 0, w, h);
    paint(frame(0), null, "#0d131499", rim * 0.46);
    paint(frame(0), null, "#d6be855e", 2);
    g.restore();
    signalLamp(signalAge);
  }
  return {
    draw,
    wipe,
    mask: () => fog?.canvas || priorMask,
    lift() {
      previous = null;
    },
    progress,
    get lampAt() {
      return [lampX, lampY];
    },
  };
}
