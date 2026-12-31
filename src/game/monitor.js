// Original 115 × 87 CRT glass inside the photographed bezel. The sensor uses
// the same scale as the pen: 120 sensor pixels equal one local stroke radius.
function monitor() {
  const [u, v, radius] = props[3];
  const screen = receiver.screen;
  g.save();
  g.translate(u, v);
  // A soft spill on the worn desk follows the brightness of the received snow.
  const spill = g.createRadialGradient(0, 0, 2, 0, 0, 76);
  spill.addColorStop(0, "#ffffff15");
  spill.addColorStop(1, "#ffffff00");
  g.save();
  g.globalAlpha *= receiver.spill;
  g.translate(-4, 72);
  g.scale(1, 0.13);
  g.fillStyle = spill;
  g.fillRect(-76, -76, 152, 152);
  g.restore();
  ellipse(77, 12, 3.5, 2, "#ffffff28");
  g.beginPath();
  g.roundRect(-57.5, -43.5, 115, 87, 6);
  g.clip();
  const height = (115 * screen.height) / screen.width;
  g.imageSmoothingEnabled = true;
  g.drawImage(screen, -57.5, -height / 2, 115, height);

  // The phosphor lingers where the pen actually crossed the signal. A stray
  // line on another part of the desk must not light up the whole curve.
  if (stage === 3 && phase === "draw" && path.length > 1) {
    const stride = Math.max(1, Math.floor(path.length / 256));
    g.save();
    g.beginPath();
    const wave = shape(3);
    for (let i = 0; i < wave.length; i += 3) {
      const point = wave[i];
      let j = path.length - 1;
      while (j >= 0 && distance(path[j], point) >= 0.12) j -= stride;
      if (j < 0) continue;
      const x = point[0] * radius,
        y = point[1] * radius;
      g.moveTo(x + 3, y);
      g.arc(x, y, 3, 0, T);
    }
    g.clip();
    g.globalCompositeOperation = "screen";
    g.globalAlpha = 0.52;
    g.drawImage(screen, -57.5, -height / 2, 115, height);
    g.restore();
  }
  // Keep the snow clipped to the glass but sampled in display pixels.
  // It stays live even when the recovered signal no longer changes.
  sensorNoise(g, roomFrame, frameTime, 1, { crt: true });
  g.fillStyle = "#00000038";
  for (let y = -43; y < 44; y += 2.5) g.fillRect(-58, y, 116, 0.65);
  g.scale(1, 0.76);
  const glass = g.createRadialGradient(0, 0, 30, 0, 0, 75);
  glass.addColorStop(0, "#00000000");
  glass.addColorStop(0.66, "#0000003b");
  glass.addColorStop(1, "#000000c9");
  g.fillStyle = glass;
  g.fillRect(-58, -58, 116, 116);
  g.restore();
}
