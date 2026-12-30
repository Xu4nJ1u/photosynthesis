// Reference positions on the 1440 × 900 storyboard frame, in illumination order.
const lamps = [
  [350, 164],
  [559, 288],
  [498, 383],
  [610, 450],
];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function resample(path, step) {
  const out = [path[0]];
  let walked = 0,
    next = step;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      d = distance(a, b);
    while (next < walked + d) {
      out.push(mix(a, b, (next - walked) / d));
      next += step;
    }
    walked += d;
  }
  out.push(path.at(-1));
  return { out, walked };
}
// Pair each part of the hand-drawn line with its corresponding arm segment.
// Both endpoints and both bends must occur in order, even for a sparse stroke.
function fitRoute(path) {
  if (path.length < 2) return null;
  const target =
    distance(path[0], lamps[0]) < distance(path[0], lamps[3])
      ? lamps
      : lamps.slice().reverse();
  if (
    distance(path[0], target[0]) > 43 ||
    distance(path.at(-1), target[3]) > 43
  )
    return null;
  const { out, walked } = resample(path, 4);
  if (walked < 330 || walked > 780) return null;
  const pins = [0];
  for (const corner of target.slice(1, 3)) {
    let best = 39,
      index = -1;
    for (let i = pins.at(-1) + 1; i < out.length - 1; i++) {
      const d = distance(out[i], corner);
      if (d < best) {
        best = d;
        index = i;
      }
    }
    if (index < 0) return null;
    pins.push(index);
  }
  pins.push(out.length - 1);
  const snap = [target[0]];
  for (let j = 0; j < 3; j++) {
    const a = target[j],
      b = target[j + 1],
      size = distance(a, b),
      n = pins[j + 1] - pins[j];
    let error = 0,
      furthest = 0;
    for (let k = 1; k <= n; k++) {
      const p = out[pins[j] + k];
      const u = Math.max(
        0,
        Math.min(
          1,
          ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) /
            (size * size),
        ),
      );
      const d = distance(p, mix(a, b, u));
      if (d > 55 || (furthest - u) * size > 52) return null;
      error += d;
      furthest = Math.max(furthest, u);
      snap.push(mix(a, b, k / n));
    }
    if (error / n > 26) return null;
  }
  return { out, snap };
}
