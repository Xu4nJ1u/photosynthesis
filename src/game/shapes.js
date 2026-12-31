// All clues, ink and reflected parts share the same local coordinates.
const contours = new Map();
function shape(n) {
  if (contours.has(n)) return contours.get(n);
  const curve = (f) =>
    Array.from({ length: 241 }, (_, i) => f(i / 240, (i * T) / 240));
  const corners = (pts) =>
    curve((t) => {
      const f = t * (pts.length - 1),
        j = Math.min(pts.length - 2, Math.floor(f));
      return mix(pts[j], pts[j + 1], f - j);
    });
  let v;
  switch (n) {
    case 0:
      v = curve((_, a) => [sin(a), -cos(a)]);
      break;
    case 1:
      // The line on the reflected face echoes the same two turns.
      v = corners(
        lamps.map(([x, y]) => [(x - 938) / 147.5, (y - 297.5) / 147.5]),
      );
      break;
    case 2:
      v = corners([
        [-1, 0],
        [0, -0.73],
        [1, 0],
        [0, 0.73],
        [-1, 0],
      ]);
      break;
    case 3:
      v = curve((t) => [2 * t - 1, -0.39 * sin(3 * PI * t)]);
      break;
    case 4:
      v = curve((_, a) => [
        0.56 * sin(a),
        -cos(a) * (0.72 + 0.28 * abs(cos(a))),
      ]);
      break;
    case 5:
      v = curve((_, a) => [sin(a), -0.45 * sin(2 * a)]);
      break;
    case 6:
      v = curve((t, a) => [
        (1 - 0.92 * t) * sin(1.5 * a),
        -(1 - 0.92 * t) * cos(1.5 * a),
      ]);
      break;
    case 7: {
      // Two pairs of lobes with a narrow, unbroken waist. No crossing.
      const right = [
        [0, -0.17],
        [0.15, -0.38],
        [0.53, -0.66],
        [0.84, -0.76],
        [0.99, -0.69],
        [1, -0.48],
        [0.93, -0.24],
        [0.79, -0.06],
        [0.63, 0.025],
        [0.79, 0.17],
        [0.8, 0.36],
        [0.72, 0.56],
        [0.58, 0.68],
        [0.42, 0.69],
        [0.24, 0.56],
        [0.09, 0.29],
        [0, 0.16],
      ];
      const side = Array.from({ length: 121 }, (_, i) => {
        const t = (i / 120) * (right.length - 1),
          j = Math.min(right.length - 2, Math.floor(t)),
          u = t - j;
        return [0, 1].map((k) => {
          const [a, b, c, d] = [-1, 0, 1, 2].map(
            (m) => right[Math.max(0, Math.min(right.length - 1, j + m))][k],
          );
          return (
            b +
            0.5 *
              u *
              (c -
                a +
                u * (2 * a - 5 * b + 4 * c - d + u * (-a + 3 * b - 3 * c + d)))
          );
        });
      });
      v = side.concat(
        side
          .slice(0, -1)
          .reverse()
          .map(([x, y]) => [-x, y]),
      );
      break;
    }
  }
  contours.set(n, v);
  return v;
}
function evenPath(points, count = 128) {
  const total = points
    .slice(1)
    .reduce((sum, p, i) => sum + distance(p, points[i]), 0);
  if (total < 0.01) return null;
  const { out } = resample(points, total / count);
  return { total, points: out.slice(0, count).concat([points.at(-1)]) };
}
function pathBox(pts) {
  const x = pts.map((p) => p[0]),
    y = pts.map((p) => p[1]);
  const a = Math.min(...x),
    b = Math.max(...x),
    c = Math.min(...y),
    d = Math.max(...y);
  return [(a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2];
}
function intersectsCenter(pts) {
  // Close the small pen gap before testing a loop that starts at the crossing.
  const side = (a, b, p) =>
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const ring = pts.concat([pts[0]]);
  for (let i = 0; i < pts.length; i++) {
    if (abs(pts[i][0]) > 0.32 || abs(pts[i][1]) > 0.27) continue;
    for (let j = i + 30; j < Math.min(i + pts.length - 29, pts.length); j++) {
      const a = ring[i],
        b = ring[i + 1],
        c = ring[j],
        d = ring[j + 1];
      if (
        side(a, b, c) * side(a, b, d) <= 0 &&
        side(c, d, a) * side(c, d, b) <= 0 &&
        distance(a, c) <= distance(a, b) + distance(c, d) + 0.001
      )
        return true;
    }
  }
  return false;
}
// Arc-length alignment tolerates speed changes and arbitrary starts on closed figures.
function fitShape(n, path, reference = shape(n)) {
  if (path.length < 3) return null;
  const naturalLeaf = n === 4 && reference !== shape(4);
  const raw = evenPath(path),
    ref = evenPath(reference);
  if (!raw) return null;
  const loop = ![3, 6].includes(n),
    input = raw.points,
    ideal = ref.points;
  const [x, y, rx, ry] = pathBox(input),
    [u, v, sx, sy] = pathBox(ideal);
  const k = (rx * sx + ry * sy) / (sx * sx + sy * sy);
  if (
    k < 0.55 ||
    k > 1.55 ||
    hypot(x - u, y - v) > 0.55 ||
    raw.total / k < ref.total * 0.69 ||
    raw.total / k > ref.total * 1.62
  )
    return null;
  if (loop && distance(path[0], path.at(-1)) > 0.53 * k) return null;
  const p = input.map(([a, b]) => [(a - x) / k + u, (b - y) / k + v]);
  const ratio = rx / ry;
  if (n === 2 && (ratio < 0.94 || ratio > 2.2)) return null;
  if (naturalLeaf) {
    if (ratio < 0.19 || ratio > 0.69 || hypot(x - u, y - v) > 0.43) return null;
  } else if (n === 4 && (ratio < 0.32 || ratio > 0.82)) return null;
  if (n === 5 && (ratio < 1.21 || !intersectsCenter(p))) return null;
  if (n === 7 && (ratio < 0.85 || ratio > 2.18 || intersectsCenter(p)))
    return null;
  if (n === 7) {
    // Both wing pairs dip toward the thorax. A plain oval has no waist.
    const waist = p.filter(([a]) => abs(a) < 0.18);
    if (![-1, 1].every((d) => waist.some(([, b]) => d * b > 0 && d * b < 0.52)))
      return null;
  }
  if (
    n === 3 &&
    (ratio < 1.32 ||
      ratio > 5 ||
      ![-1, 1].every((sign) =>
        p.some(([a, b]) => a * sign > 0.36 && b < -0.16),
      ) ||
      !p.some(([a, b]) => abs(a) < 0.27 && b > 0.15))
  )
    return null;
  if (n === 6) {
    const rad = p.map((q) => hypot(...q));
    if (
      Math.min(rad[0], rad.at(-1)) > 0.38 ||
      Math.max(rad[0], rad.at(-1)) < 0.65
    )
      return null;
    let turn = 0;
    for (let i = 1; i < p.length; i++) {
      const [a, b] = p[i - 1],
        [c, d] = p[i];
      if (rad[i] > 0.14 && rad[i - 1] > 0.14)
        turn += Math.atan2(a * d - b * c, a * c + b * d);
    }
    if (abs(turn) < 6.5 || abs(turn) > 12.6) return null;
  }
  // Compare area in the bounding box; a circle must not substitute for corners.
  if (n === 2 || n === 4) {
    const area =
      abs(
        input.reduce((a, [x, y], i) => {
          const q = input[(i + 1) % input.length];
          return a + x * q[1] - y * q[0];
        }, 0),
      ) /
      (8 * rx * ry);
    if (n === 2 ? area > 0.683 : area < (naturalLeaf ? 0.42 : 0.59))
      return null;
  }
  let error = Infinity,
    snap;
  for (const direction of [1, -1])
    for (let start = 0; start < (loop ? 128 : 1); start++) {
      const candidate = (i) =>
        ideal[
          loop
            ? (start + direction * i + 128) % 128
            : direction > 0
              ? i
              : 128 - i
        ];
      let sum = 0;
      for (let i = 0; i <= 128; i++) sum += distance(p[i], candidate(i)) ** 2;
      if (sum < error) {
        error = sum;
        snap = input.map((_, i) => candidate(i));
      }
    }
  const tolerance = naturalLeaf
    ? 0.25
    : [0, 0, 0.212, 0.26, 0.218, 0.26, 0.265, 0.29][n];
  if (Math.sqrt(error / 129) > tolerance) return null;
  return { out: input, snap };
}

// Align the actual oblique blade with its stem-to-tip axis for scoring. The
// foreground leaf is never part of the reference. Rotate the snap back to the
// room so a stroke starting on either flank stays under the player's hand.
function fitDewLeaf(path, bend) {
  const [x, y, r] = dewPose;
  const edge = dewRim.map(([a, b]) => [
    (656 + a - x) / r,
    (531 + b - (a * bend) / 52 - y) / r,
  ]);
  const length = hypot(52, 38 + bend),
    c = (38 + bend) / length,
    s = -52 / length;
  const upright = ([a, b]) => [c * a - s * b, s * a + c * b];
  const restore = ([a, b]) => [c * a + s * b, -s * a + c * b];
  const fit = fitShape(4, path.map(upright), edge.map(upright));
  return fit && { out: fit.out.map(restore), snap: fit.snap.map(restore) };
}
