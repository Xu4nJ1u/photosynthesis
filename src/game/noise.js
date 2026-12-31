// The same sensor is in use from Boundary onward. Only the signal level
// changes; a camera gesture never resizes the dots or resets their phase.
const faintGrain = 0.1;
const noiseRate = 24;
const noiseFrame = (t) => Math.floor(t * noiseRate);
let grainPattern;
function makeGrain(ctx) {
  const tile = document.createElement("canvas");
  tile.width = 359;
  tile.height = 263;
  const buffer = tile.getContext("2d");
  const data = buffer.createImageData(tile.width, tile.height);
  let seed = 2179;
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const value = 255 * (seed / 4294967296) ** 1.65;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = value;
    data.data[i + 3] = 255;
  }
  buffer.putImageData(data, 0, 0);
  return ctx.createPattern(tile, "repeat");
}
function sensorNoise(ctx, view, time, strength, { front, behind = 0, crt = false } = {}) {
  grainPattern ??= makeGrain(ctx);
  const frame = noiseFrame(time);
  const dx = (frame * 137 + (crt ? 71 : 0)) % 359;
  const dy = (frame * 83 + (crt ? 113 : 0)) % 263;
  const [left, top, width, height] = view.frame;
  const dpr = ctx.canvas.width / (2 * left + width);
  ctx.save();
  // Device-space clips survive resetting the camera transform.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const alpha = ctx.globalAlpha * (crt ? 0.34 : 0.22) * (reduced() ? 0.35 : 1);
  ctx.globalCompositeOperation = "screen";
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = grainPattern;
  ctx.translate(-dx, -dy);
  function paint(level) {
    ctx.globalAlpha = alpha * level;
    ctx.fillRect(left + dx, top + dy, width, height);
  }
  if (!front) paint(strength);
  else {
    // Light & Shade exposes noise behind the crest; Noise clears it.
    // Disjoint bands keep the two levels from stacking on top of each other.
    const [x, y] = view.point(front.center);
    const steps = 5;
    function circle(i) {
      const r = (front.radius + (1 - (i + 0.5) / steps) * front.width) * view.s;
      ctx.moveTo(x + dx + r, y + dy);
      ctx.arc(x + dx, y + dy, r, 0, T);
    }
    for (let i = 0; i <= steps; i++) {
      const level = strength + (behind - strength) * i / steps;
      if (level <= 0) continue;
      ctx.save();
      ctx.beginPath();
      if (i === 0) ctx.rect(left + dx, top + dy, width, height);
      else circle(i - 1);
      if (i < steps) circle(i);
      ctx.clip("evenodd");
      paint(level);
      ctx.restore();
    }
  }
  ctx.restore();
}
