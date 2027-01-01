// All positions are in the original 1440 × 900 eye. In particular, the
// butterfly lands on this frame's fingertip, not a guessed screen point.
const { sin, cos, PI, atan2 } = Math;
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const lerp = (a, b, k) => a + (b - a) * k;
const join = 3.38;
export function alight(g, age, tip, origin, safe, draw) {
  const k = ease(age / 2.4),
    off = clamp((age - 4.05) / 1.65);
  if (off >= 1) return;
  const perched = ease((age - 1.95) / 0.45) * (1 - ease((age - 3.86) / 0.27));
  // The feet move with the finger through its first twitch.
  const u = tip[0],
    v = tip[1] - 13;
  g.save();
  if (perched > 0) {
    g.globalAlpha = 0.32 * perched;
    g.fillStyle = "#432a19";
    g.beginPath();
    g.ellipse(u, v + 16, 12, 3.5, -0.1, 0, 2 * PI);
    g.fill();
  }
  if (safe) {
    g.globalAlpha = perched;
    draw(g, u, v, 43, 0.88, -0.24);
    g.restore();
    return;
  }
  g.globalAlpha = 1;
  const glide = (a) => {
    const t = join + a,
      b = ease(a / 2.4),
      q = clamp((a - 4.05) / 1.65);
    // Drop into the lower field before the eye follows down. Curve back
    // over the index knuckle instead of diving straight at the hand.
    const phase = PI * b;
    // Aim at the eventual perch, not the off-screen hand entering the frame.
    const track = ease((a - 1.65) / 0.32);
    return [
      lerp(734.4 + 15 * sin(4.2 * t), lerp(855, u, track), b) +
        163 * sin(phase) +
        757 * q * q,
      lerp(420.3 + 11 * cos(4.2 * t), lerp(467, v, track), b) +
        54 * sin(phase) +
        46 * sin(phase * 2) -
        675 * q +
        40 * sin(PI * q * 2),
    ];
  };
  const [x, y] = glide(age),
    a = glide(age - 0.006),
    b = glide(age + 0.006);
  const bearing = atan2(b[0] - a[0], a[1] - b[1]);
  const r = lerp(145, 43, k) - 22 * off;
  const fly = ease((age - 3.87) / 0.27),
    rest = -0.24;
  const flap = 22 * (origin + join + age);
  if (age < 0.58) {
    // Blend from the same oblique projection used as she approaches.
    const t = join + age,
      turn = ease(age / 0.58);
    const dx = 0.74 * Math.tanh((63 * cos(4.2 * t)) / 300);
    const dy = -0.52 + 0.23 * Math.tanh((-46.2 * sin(4.2 * t)) / 180);
    const start = atan2(dx, -dy),
      yaw = lerp(start, bearing, turn);
    const inclination = lerp(Math.acos(Math.hypot(dx, dy)), 0, turn);
    const f = Math.cos(inclination);
    draw(g, x, y, r, 1, yaw, {
      forward: [sin(yaw) * f, -cos(yaw) * f, sin(inclination)],
      bank: lerp(0.25 * dx + 0.06 * sin(4 * t), yaw, turn),
      beat: lerp(
        0.29 + 0.32 * cos(flap),
        Math.acos(0.085 + 0.915 * (0.65 + 0.31 * cos(flap))),
        turn,
      ),
    });
  } else {
    const settle = ease((age - 1.9) / 0.49);
    const yaw = fly ? lerp(rest, bearing, fly) : lerp(bearing, rest, settle);
    draw(
      g,
      x,
      y,
      r,
      lerp(0.65 + 0.31 * cos(flap), 0.69 + 0.21 * cos(age * 4.2), perched),
      yaw,
    );
  }
  g.restore();
}
