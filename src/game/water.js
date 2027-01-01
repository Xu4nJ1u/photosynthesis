// One clock spans the end of Boundary and the beginning of Light & Shade.
// The water has no painted area. Bend only the pixels crossed by a crest.
const dropPeriod = 4.7;
const fallPoint = [604, 804];
function makeWaterField() {
  const width = 328,
    height = 164,
    half = width / 2,
    mid = height / 2;
  const tile = document.createElement("canvas");
  tile.width = width;
  tile.height = height;
  const ctx = tile.getContext("2d", { willReadFrequently: true });
  const frame = ctx.createImageData(width, height);
  const bands = Array.from({ length: 159 }, () => []);
  for (let j = 0; j < height; j++) {
    const depth = fallPoint[1] + j - mid - shardPose[1];
    if (depth <= 0) continue; // The real shard, including its lip, cannot move.
    for (let i = 0; i < width; i++) {
      const d = Math.round(hypot(i - half, (j - mid) / 0.46));
      if (d < bands.length) bands[d].push(4 * (j * width + i));
    }
  }
  const layers = new WeakMap();
  function bend(g, layer, front, strength) {
    const left = fallPoint[0] - half,
      top = fallPoint[1] - mid;
    let source = layers.get(layer);
    if (!source) {
      // During the full-screen wave, sample the current mix of both rooms.
      if (layer) {
        ctx.drawImage(layer, -left, -top);
      } else {
        const m = g.getTransform();
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(
          g.canvas,
          m.e + m.a * left,
          m.f + m.d * top,
          width * m.a,
          height * m.d,
          0,
          0,
          width,
          height,
        );
      }
      source = ctx.getImageData(0, 0, width, height).data;
      if (layer) layers.set(layer, source);
    }
    const out = frame.data,
      stride = width * 4;
    out.fill(0);
    for (
      let d = Math.max(0, Math.floor(front - 64));
      d <= Math.min(158, Math.ceil(front + 8));
      d++
    ) {
      const gap = front - d;
      const slope =
        sin(0.32 * gap) * ease((gap + 8) / 10) * ease((64 - gap) / 54);
      const dy = 5.8 * slope * strength * ease((158 - d) / 25);
      if (abs(dy) < 0.04) continue;
      for (const i of bands[d]) {
        const depth = Math.floor(i / stride) + top - shardPose[1];
        const delta = dy * ease(depth / 9);
        const j = i + Math.floor(delta) * stride,
          f = delta - Math.floor(delta);
        for (let c = 0; c < 3; c++)
          out[i + c] = source[j + c] * (1 - f) + source[j + stride + c] * f;
        out[i + 3] = 255 * ease(abs(delta) / 0.42);
      }
    }
    ctx.putImageData(frame, 0, 0);
    g.drawImage(tile, left, top);
  }
  return { bend };
}
let waterField;
function waterDetail(g, view, time, layer, tone = 0, leaf) {
  const age = reduced() ? 3.65 : time % dropPeriod;
  g.save();
  g.translate(view.x, view.y);
  g.scale(view.s, view.s);
  const u = clamp(age / 2.55);
  if (u < 1) {
    const front = 189 * (1 - (1 - u) ** 1.52);
    const strength = ease(front / 11) * (1 - ease((u - 0.24) / 0.76));
    waterField ??= makeWaterField();
    waterField.bend(g, layer, front, strength);
    g.save();
    g.beginPath();
    g.rect(0, shardPose[1] + 1, 1440, 900 - shardPose[1]);
    g.clip();
    g.translate(...fallPoint);
    g.globalCompositeOperation = "lighter";
    for (let j = 0; j < 2; j++) {
      const r = front - 19 * j;
      if (r < 1) continue;
      const fade = ease(r / 9) * ease((161 - r) / 92) * (j ? 0.31 : 0.68);
      for (let i = 0; i < 80; i++) {
        const a = (T * i) / 80 + j * 0.7;
        const shine = cos(a * 3 + 0.55) + 0.36 * sin(7 * a - 0.067 * r);
        if (shine < 0.05) continue;
        g.beginPath();
        g.ellipse(0, 0, r, r * 0.46, 0, a, a + T / 80);
        g.lineWidth = 0.65 + 0.82 * shine;
        g.strokeStyle = `rgba(238,243,245,${fade * shine})`;
        g.stroke();
      }
    }
    for (const [dx, life, size] of [
      [-16, 0.19, 1],
      [-7, 0.32, 1.6],
      [3, 0.28, 1.3],
      [12, 0.21, 1.4],
      [16, 0.14, 0.8],
    ]) {
      if (age >= life) continue;
      const p = age / life;
      g.beginPath();
      g.ellipse(dx * p, -560 * age * (life - age), size, size * 1.3, 0, 0, T);
      g.fillStyle = `rgba(255,255,255,${1 - p * p})`;
      g.fill();
    }
    g.restore();
  }
  // Wind catches the surface below the glass. The very short highlights
  // cross the existing floor without adding a painted water boundary.
  if (leaf?.gustAge > 0.75 && leaf.gustAge < 3.75) {
    const k = (leaf.gustAge - 0.75) / 3;
    g.save();
    g.globalCompositeOperation = "screen";
    for (let i = 0; i < 14; i++) {
      const x = 705 - 181 * k + 65 * sin(i * 7.6),
        y = 807 + 33 * cos(i * 8.3) + 8 * k;
      g.globalAlpha = 0.34 * sin(PI * k) ** 2 * sin(i * 3.8 + k * 8) ** 2;
      g.beginPath();
      g.ellipse(x, y, 9 + 6 * cos(i), 0.68, -0.06, 0, T);
      g.fillStyle = "#ffe7ad";
      g.fill();
    }
    g.restore();
  }
  drawDew(g, age, tone, leaf);
  g.restore();
}
