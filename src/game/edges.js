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
  // Mute the old wrist lamp so it doesn't compete with the four diagnostic lights.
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
  // The maintenance cable and its extra contacts exist only in this storyboard.
  e.lineJoin = "round";
  e.lineCap = "round";
  e.beginPath();
  for (const p of lamps) e.lineTo(...p);
  for (const [width, color] of [
    [13, "#08090bc0"],
    [7, "#cecece"],
    [4, "#1d1e20"],
  ]) {
    e.lineWidth = width;
    e.strokeStyle = color;
    e.stroke();
  }
  for (const [x, y] of lamps) {
    e.beginPath();
    e.arc(x, y, 10, 0, T);
    e.fillStyle = "#101213";
    e.fill();
    e.lineWidth = 2;
    e.strokeStyle = "#e6e6e6";
    e.stroke();
    e.beginPath();
    e.arc(x, y, 4, 0, T);
    e.fillStyle = "#fff";
    e.fill();
  }
  // Build a padded grayscale layer to avoid dark edges during the pan.
  b.clearRect(0, 0, 1440, 900);
  b.filter = "grayscale(1) brightness(.71) blur(23px)";
  b.drawImage(soft, 0, 0);
  s.fillStyle = "#090909";
  s.fillRect(0, 0, 1440, 900);
  s.drawImage(halo, 0, 0);
  return { soft, edges };
}
