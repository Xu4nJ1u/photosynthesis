// Coordinates are local to the glass in room.jpg, inside the original bezel.
function monitor(solved, attention) {
  g.save();
  const [u, v, radius] = props[3];
  g.translate(u, v);
  const alpha = g.globalAlpha;
  const focus = solved ? 1 : attention * attention;
  ellipse(77, 12, 3.5, 2, `rgba(255,255,255,${0.14 + 0.24 * focus})`);

  g.beginPath();
  g.roundRect(-57.5, -43.5, 115, 87, 4);
  g.clip();
  g.fillStyle = "#161616";
  g.fillRect(-58, -44, 116, 88);

  // The live trace spans 240 of the receiver's 264 pixels. Keep its aspect
  // ratio and endpoints unchanged when the solved contour takes over.
  if (solved) {
    const trace = shape(3).map(([x, y]) => [x * radius, y * radius]);
    g.lineJoin = g.lineCap = "round";
    mark(trace, "#ffffff28", 4);
    mark(trace, "#dedede", 1.5);
  } else {
    const screen = receiver.screen;
    // Below the first crest the sensor sees only snow, even in a still frame.
    g.globalAlpha = alpha * (0.42 - 0.33 * focus);
    g.imageSmoothingEnabled = false;
    g.drawImage(screen, 12, 71, 80, 51, -58, -44, 116, 88);
    if (focus > 0) {
      g.globalAlpha = alpha * 0.92 * focus;
      g.imageSmoothingEnabled = true;
      const height = (115 * screen.height) / screen.width;
      g.drawImage(screen, -57.5, -height / 2, 115, height);
    }
    g.globalAlpha = alpha;
  }

  g.fillStyle = "#00000038";
  for (let y = -43; y < 44; y += 2.5) g.fillRect(-58, y, 116, 0.65);
  const glass = g.createLinearGradient(-6, -44, 6, 44);
  glass.addColorStop(0, "#00000090");
  glass.addColorStop(0.16, "#ffffff13");
  glass.addColorStop(0.42, "#ffffff00");
  glass.addColorStop(0.72, "#00000000");
  glass.addColorStop(1, "#0000009c");
  g.fillStyle = glass;
  g.fillRect(-58, -44, 116, 88);
  g.restore();
}
