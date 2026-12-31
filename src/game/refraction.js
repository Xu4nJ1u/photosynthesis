// Propagate in the full room, not in a snapshot of the visible crop. Camera
// changes reproject the same wave without resetting or resampling its history.
function createRefraction(g, beforeLayer, afterLayer, release) {
  const w = beforeLayer.width,
    h = beforeLayer.height;
  const x0 = release[0] - 0.5,
    y0 = release[1] - 0.5;
  const far = hypot(Math.max(x0, w - 1 - x0), Math.max(y0, h - 1 - y0));
  const pitch = 52;
  const buffer = document.createElement("canvas");
  buffer.width = w;
  buffer.height = h;
  const ctx = buffer.getContext("2d", {
    alpha: false,
    willReadFrequently: true,
  });
  function sample(layer) {
    ctx.drawImage(layer, 0, 0);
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
  function draw(progress, view, paintFront) {
    const still = reduced();
    const front = (far + 3 * pitch) * progress * (1.32 - 0.32 * progress);
    const power = still
      ? 0
      : ease(front / pitch) *
        ease((1 - progress) / 0.21) *
        (1 - 0.49 * progress);
    const amplitude = (6 * power) / Math.max(1, view.s);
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
    g.drawImage(buffer, ...view.rect);
    if (paintFront) {
      paintFront({
        center: release,
        crest: front,
        radius: Math.max(0, front - 0.55 * pitch),
        width: 1.12 * pitch,
      });
    }
    // Dynamic details can follow the same front without freezing their clock.
    return (p) => ease(((front - distance(p, release)) / pitch + 0.55) / 1.12);
  }
  return { draw };
}
