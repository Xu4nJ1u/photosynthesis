// Calculate the edge map once from the original image, before simulated defocus.
function roomLayers(image) {
  const make = () => {
    const c = document.createElement("canvas");
    c.width = 1440;
    c.height = 900;
    return c;
  };
  const soft = make(),
    edges = make(),
    halo = make();
  const s = soft.getContext("2d"),
    e = edges.getContext("2d"),
    b = halo.getContext("2d");
  // Keep the old wrist highlight subordinate to light on the glass.
  s.drawImage(image, 0, 0);
  const dim = s.createRadialGradient(606, 388, 2, 606, 388, 54);
  dim.addColorStop(0, "#313131ed");
  dim.addColorStop(1, "#31313100");
  s.fillStyle = dim;
  s.fillRect(552, 334, 108, 108);
  e.filter = "grayscale(1) blur(1.6px)";
  e.drawImage(soft, 0, 0);
  e.filter = "none";
  const frame = e.getImageData(0, 0, 1440, 900),
    pixels = frame.data;
  const mono = new Uint8Array(1440 * 900);
  for (let i = 0; i < mono.length; i++) mono[i] = pixels[i * 4];
  // Sobel horizontal and vertical derivatives, with a soft threshold for fine foliage.
  const w = 1440;
  for (let y = 0; y < 900; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = i * 4;
      const gx =
        mono[i - w + 1] +
        2 * mono[i + 1] +
        mono[i + w + 1] -
        mono[i - w - 1] -
        2 * mono[i - 1] -
        mono[i + w - 1];
      const gy =
        mono[i + w - 1] +
        2 * mono[i + w] +
        mono[i + w + 1] -
        mono[i - w - 1] -
        2 * mono[i - w] -
        mono[i - w + 1];
      const border = Math.min(x, y, 1439 - x, 899 - y);
      const mag =
        border < 6 ? 0 : Math.max(0, Math.sqrt(gx * gx + gy * gy) - 10);
      const v = 221 * (1 - Math.exp(-mag / 86));
      pixels[j] = 5 + v;
      pixels[j + 1] = 7 + v;
      pixels[j + 2] = 8 + v;
      pixels[j + 3] = 255;
    }
  e.putImageData(frame, 0, 0);
  b.filter = "blur(6px)";
  b.drawImage(edges, 0, 0);
  b.filter = "none";
  e.globalCompositeOperation = "lighter";
  e.globalAlpha = 0.31;
  e.drawImage(halo, 0, 0);
  e.globalAlpha = 1;
  e.globalCompositeOperation = "source-over";
  // Before the repair only broad, dim variations reach the sensor. Defocus
  // before painting any fissure so the underlying solution cannot leak through.
  s.fillStyle = "#000";
  s.fillRect(0, 0, 1440, 900);
  s.filter = "grayscale(1) blur(41px) brightness(0.57)";
  s.drawImage(edges, 0, 0);
  s.filter = "none";
  glassFissure(e, true);
  drawShard(e, true);
  return { soft, edges };
}
