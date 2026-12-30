// The waterline is the local x axis. Mirror the actual chipped edge, not a
// second ideal triangle. Only the lower half is later disturbed by a drop.
const shardPose = [636, 756, 74];
function drawShard(ctx, edges) {
  const [x, y, r] = shardPose;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 74, r / 74);
  ctx.lineJoin = "bevel";
  const lip = [
    [-74, 0],
    [-64, -6.3],
    [-43, -22],
    [-40, -22.7],
    [-39, -25],
    [-25, -34.8],
    [-23.6, -34.5],
    [-21, -38],
    [-4.5, -50.3],
    [-4.5, -51.7],
    [0, -54],
    [13, -44.7],
    [16.1, -41.5],
    [21, -39.1],
    [47, -20],
    [50.2, -16],
    [54, -15.7],
    [74, 0],
  ];
  function cut(points, color, width) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    if (width) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function pane() {
    // Reflect a sliver of bright sky off one bevel. The original vegetation
    // remains visible through the darker portion of the shard.
    const sky = ctx.createLinearGradient(-49, -37, 38, 8);
    sky.addColorStop(0, edges ? "#0a0d10aa" : "#18202256");
    sky.addColorStop(0.44, edges ? "#101417ac" : "#72848658");
    sky.addColorStop(0.46, edges ? "#272a2db5" : "#d9e7e998");
    sky.addColorStop(0.58, edges ? "#1c2024aa" : "#c9dadc68");
    sky.addColorStop(1, edges ? "#0a0b0c99" : "#19252858");
    cut(lip, sky);
    cut(
      [
        [-40, -22],
        [-23.6, -34.5],
        [-30, -25.5],
        [-54, -10.8],
      ],
      "#dffaff44",
    );
    cut(
      [
        [0, -54],
        [14, -41],
        [38, -4],
        [22, -19],
      ],
      edges ? "#c1cbd41c" : "#eaf5f759",
    );
    cut(
      [
        [47, -20],
        [50, -16],
        [54, -15.7],
        [40, -15.8],
      ],
      "#e4f9ffac",
    );
    cut(
      [
        [-4, -50],
        [-14, -37],
        [-17, -28],
        [-29, -19],
      ],
      "#e4f4ff88",
      0.72,
    );
    cut(
      [
        [-17, -28],
        [-16, -23],
        [-19, -17],
      ],
      "#eafaff69",
      0.55,
    );
    cut(
      [
        [13, -44],
        [12, -40],
        [18, -31],
      ],
      "#fcffff85",
      0.9,
    );
    cut(lip, "#020506d9", 3.8);
    cut(lip, edges ? "#d8dee2" : "#c7d7d9", 1.55);
    cut(lip.slice(6, 12), "#ffffff", 2.1);
    cut(
      [
        [-63, -5],
        [-45, -17.8],
        [-40, -22],
      ],
      "#f2ffffa0",
      1.1,
    );
    cut(
      [
        [3, -49.5],
        [18, -37.5],
        [46, -19],
      ],
      "#f7ffff9c",
      0.8,
    );
    cut(
      [
        [55, -14.5],
        [71, -2],
      ],
      "#fffffff0",
      1.5,
    );
  }
  // Thin horizontal interruptions soften the mirrored highlights. No fill
  // anywhere outside the glass: even a still floor keeps its own tile seams.
  ctx.save();
  ctx.scale(1, -1);
  ctx.globalAlpha = edges ? 0.72 : 0.53;
  ctx.save();
  ctx.beginPath();
  let row = 0;
  for (const [depth, gap] of [
    [4, 0.65],
    [11, 1.15],
    [15, 0.6],
    [26, 1.05],
    [35, 0.7],
    [43, 1.15],
    [57, 0],
  ]) {
    ctx.rect(-76, -depth, 152, depth - row);
    row = depth + gap;
  }
  ctx.clip();
  pane();
  ctx.restore();
  for (const [u, depth, w] of [
    [54, 15, 7],
    [-38, 26, 9],
    [-16, 43, 6],
    [26, 35, 5],
    [0, 53, 4],
  ]) {
    cut(
      [
        [u - w, -depth],
        [u, -depth - 0.9],
        [u + w, -depth],
      ],
      "#f6ffffb0",
    );
  }
  ctx.restore();
  pane();
  // Only the three exposed tips catch the light, not the reflected apex.
  if (edges) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glint = ctx.createRadialGradient(0, 0, 0, 0, 0, 12);
    glint.addColorStop(0, "#f8fdffed");
    glint.addColorStop(0.14, "#f1faffac");
    glint.addColorStop(0.35, "#e4f4ff42");
    glint.addColorStop(1, "#e4f4ff00");
    for (const vertex of [lip[0], lip[10], lip.at(-1)]) {
      ctx.save();
      ctx.translate(...vertex);
      ctx.scale(1, 0.8);
      ctx.fillStyle = glint;
      ctx.fillRect(-12, -12, 24, 24);
      ctx.restore();
    }
    ctx.restore();
  }
  for (const [u, v, length] of [
    [-79, 0.4, 25],
    [-50, 1.2, 20],
    [-45, -0.6, 12],
    [12, 0.5, 31],
    [50, -0.2, 29],
    [68, 1.3, 16],
  ]) {
    cut(
      [
        [u, v],
        [u + length * 0.3, v - 0.65],
        [u + length, v],
      ],
      "#f1fcffbd",
    );
  }
  ctx.restore();
}
