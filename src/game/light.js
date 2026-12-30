/*BRUSH*/// A short feather of amber specks on either side of a live contact. No hard-edged arc primitive.
function feather(a, span, strength, t) {
  if (strength < 0.012) return;
  const n = Math.max(14, Math.ceil((R * span) / 3));
  for (let j = -n; j <= n; j++) {
    const u = j / n,
      phase = a * 47 + u * 117,
      falloff = (1 - u * u) ** 2 * strength,
      theta = a + span * u;
    const jitter =
      sin(phase * 51.81) * (1 + abs(u) * 1.5) +
      sin(phase * 0.041 + t * 2.1) * 0.9;
    const x = cos(theta) * (R + jitter),
      y = sin(theta) * (R + jitter);
    light("gold", x, y, 13 + 2 * cos(phase), falloff * 0.123);
    light(
      "hot",
      x,
      y,
      1.8 + sin(phase * 3.2) * 0.77,
      falloff * (0.26 + 0.23 * cos(phase * 1.4 + t * 1.9)),
    );
  }
}
function guideLights(t, count, cursor, fixing, warp) {
  const v = reduced() ? 0 : t;
  let f = t - failedAt;
  const auto = (!miss && count > 7) || miss > 0;
  const stronger = miss >= 2 || (!miss && count > 15);
  let guide = null;
  if (id === null && !fixing && auto) {
    const age = miss ? f : count - 7;
    const u = age % (stronger ? 4.7 : 3.25);
    const begin =
      miss && stroke.length
        ? (Math.round(atan2(stroke.at(-1)[1], stroke.at(-1)[0]) / (T / 8)) *
            T) /
          8
        : -PI / 2;
    if (!reduced()) {
      const leg = stronger ? 2.8 : 1.35;
      guide = begin + (T / 8) * ease(u / leg) * (stronger ? 3 : 1);
      const alpha = ease(u / 0.33) * (1 - ease((u - leg + 0.1) / 0.6));
      feather(guide, 0.36, alpha, v);
      light("hot", R * cos(guide), R * sin(guide), 9, alpha * 0.94);
      light("gold", R * cos(guide), R * sin(guide), 34, alpha * 0.54);
    }
  }
  for (const [i, a] of nodes.entries()) {
    const x = cos(a),
      y = sin(a),
      dist = cursor ? hypot(cursor[0] - x, cursor[1] - y) : 3;
    const near = ease((1.14 - dist) / 0.87);
    const birth =
      fixing || id !== null || reduced()
        ? 1
        : ease((count - 0.08 - (i % 4) * 0.38) / 0.68);
    const pulse = reduced() ? 0.68 : 0.5 + 0.5 * cos(count * 2.45);
    const strongerMix = stronger ? ease((miss ? f : count - 15) / 0.85) : 0;
    const aura =
      (stronger ? 0.66 * strongerMix : reduced() && auto ? 0.47 : 0) *
      (0.68 + pulse * 0.26);
    const h = near * 0.82 + aura;
    g.save();
    g.globalAlpha = birth;
    if (!fixing) feather(a, 0.23 + near * 0.19 + (stronger ? 0.18 : 0), h, v);
    const echo =
      f < 1.1 && stroke.some(([px, py]) => hypot(px - x, py - y) < 0.37)
        ? (1 - f / 1.1) * 0.48
        : 0;
    const power = 0.48 + pulse * 0.25 + near * 0.58 + warp + echo;
    light("gold", x * R, y * R, 18 + 16 * power, power * 0.63);
    light("hot", x * R, y * R, 6 + 5 * power, power);
    g.restore();
  }
}
/*STROKE*/function paintEye(t, dt) {
  const fixing = phase === "iris",
    warp = fixing ? ease(dt / 0.77) : 0;
  g.save();
  g.translate(cx, cy);
  g.lineCap = g.lineJoin = "round";
  const f = t - failedAt,
    cursor = id !== null ? stroke.at(-1) : hover;
  g.globalCompositeOperation = "lighter";
  light("mist", 0, 0, R * 2.8, 0.022 + 0.038 * warp);
  guideLights(t, t - start, cursor, fixing, warp);
  if (!fixing) brush(t, cursor);
  if (id !== null || fixing) line(stroke, warp, 1);
  else if (f < 1.6 && stroke.length) {
    line(stroke, 0, clamp(1 - f));
    for (let [x, y] of [stroke[0], stroke.at(-1)])
      light("hot", x * R, y * R, 27, clamp(1 - f / 1.6));
  }
  if (fixing) {
    g.globalAlpha = warp;
    g.beginPath();
    g.arc(0, 0, R, 0, T);
    g.strokeStyle = "#fff3c5";
    g.lineWidth = 2;
    g.stroke();
  }
  g.restore();
}
