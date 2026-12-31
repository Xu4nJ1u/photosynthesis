// A phase front in the visible portion of the room. Sample the original
// images, never the preceding animation frame, so the wave leaves no drift.
function createRefraction(g, beforeLayer, afterLayer, view, release) {
  const [left, top, width, height] = view.frame;
  const [px, py] = view.point(release);
  const density = Math.min(g.getTransform().a, 1600 / width);
  const w = Math.round(width * density),
    h = Math.round(height * density);
  const scale = w / width;
  const x0 = (px - left) * scale - 0.5,
    y0 = (py - top) * scale - 0.5;
  const far = hypot(Math.max(x0, w - 1 - x0), Math.max(y0, h - 1 - y0));
  const pitch = Math.max(16, Math.min(52, width * 0.046)) * scale;
  const buffer = document.createElement("canvas");
  buffer.width = w;
  buffer.height = h;
  const ctx = buffer.getContext("2d", {
    alpha: false,
    willReadFrequently: true,
  });
  function sample(layer) {
    const [x, y, rw, rh] = view.rect;
    ctx.drawImage(
      layer,
      (x - left) * scale,
      (y - top) * scale,
      rw * scale,
      rh * scale,
    );
    return ctx.getImageData(0, 0, w, h).data;
  }
  const before = sample(beforeLayer),
    after = beforeLayer === afterLayer ? before : sample(afterLayer);
  const frame = ctx.createImageData(w, h),
    out = frame.data;
  const clearPixels = new Uint32Array(after.buffer);
  const pixels = new Uint32Array(out.buffer);
  const radius = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x - x0,
        dy = y - y0;
      radius[y * w + x] = Math.sqrt(dx * dx + dy * dy);
    }
  // One crest and two progressively weaker echoes. The narrow blend straddles
  // the first crest, so even at a steep angle the image bends before resolving.
  const bins = 128,
    count = bins * 4;
  const shifts = new Float32Array(count),
    clarity = new Float32Array(count);
  const glint = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const q = i / bins - 1;
    const envelope =
      ease((q + 0.44) / 0.56) *
      Math.exp(-0.84 * Math.max(0, q)) *
      ease((3 - q) / 0.64);
    shifts[i] = sin(T * (q + 0.12)) * envelope;
    clarity[i] = ease((q + 0.55) / 1.12);
    glint[i] = Math.max(0, cos(T * (q - 0.09))) ** 3 * envelope;
  }
  // Bilinear sampling is only necessary inside the moving band. Outside it
  // both the untouched and the restored pixels are exact copies.
  function channel(img, k, c, fx, fy) {
    const i = k + c,
      j = i + 4 * w;
    return (
      (img[i] + fx * (img[i + 4] - img[i])) * (1 - fy) +
      (img[j] + fx * (img[j + 4] - img[j])) * fy
    );
  }
  function draw(progress, paintFront) {
    const still = reduced();
    const front = (far + 3 * pitch) * progress * (1.32 - 0.32 * progress);
    const power = still
      ? 0
      : ease(front / pitch) *
        ease((1 - progress) / 0.21) *
        (1 - 0.49 * progress);
    const amplitude = Math.min(6, width * 0.0058) * scale * power;
    const inner = front - 3 * pitch,
      outer = front + pitch;
    out.set(before);
    for (let y = 0; y < h; y++) {
      const dy = y - y0,
        row = y * w;
      if (abs(dy) > outer) continue;
      const span = Math.sqrt(outer * outer - dy * dy);
      const lo = Math.max(0, Math.ceil(x0 - span)),
        hi = Math.min(w - 1, Math.floor(x0 + span));
      const core = abs(dy) < inner ? Math.sqrt(inner * inner - dy * dy) : 0;
      const start = Math.max(lo, Math.ceil(x0 - core)),
        end = Math.min(hi, Math.floor(x0 + core));
      if (core && start <= end)
        pixels.set(
          clearPixels.subarray(row + start, row + end + 1),
          row + start,
        );
      for (let x = lo; x <= hi; x++) {
        if (core && x === start && start <= end) {
          x = end;
          continue;
        }
        const index = row + x,
          r = radius[index];
        const bin = Math.max(
          0,
          Math.min(count - 1, Math.floor(((front - r) * bins) / pitch + bins)),
        );
        const gain = (amplitude * shifts[bin]) / Math.max(1, r);
        const sx = Math.min(w - 1.001, Math.max(0, x + (x - x0) * gain));
        const sy = Math.min(h - 1.001, Math.max(0, y + dy * gain));
        const k = 4 * (Math.floor(sy) * w + Math.floor(sx)),
          fx = sx - Math.floor(sx),
          fy = sy - Math.floor(sy);
        const mix = clarity[bin],
          shine = glint[bin] * power;
        for (let c = 0; c < 3; c++) {
          const a = channel(before, k, c, fx, fy),
            b = channel(after, k, c, fx, fy);
          const v = a + (b - a) * mix;
          out[4 * index + c] = v + shine * (v * 0.25 + 2 + 2 * c);
        }
      }
    }
    ctx.putImageData(frame, 0, 0);
    g.drawImage(buffer, left, top, width, height);
    if (paintFront) {
      const roomScale = scale * view.s;
      paintFront({
        center: release,
        radius: Math.max(0, front - 0.55 * pitch) / roomScale,
        width: (1.12 * pitch) / roomScale,
      });
    }
    // Dynamic details can follow the same front without freezing their clock.
    return (p) =>
      ease(
        ((front - distance(view.point(p), [px, py]) * scale) / pitch + 0.55) /
          1.12,
      );
  }
  return { draw };
}
