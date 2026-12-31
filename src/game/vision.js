function createVision(image) {
  const W = 1440,
    H = 900;
  function surface(width = W, height = H) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext("2d");
  }
  const ramp = (v, a, b) => ease(clamp((v - a) / (b - a)));
  const mix = (a, b, f) => a + (b - a) * f;

  // 蝶翼跨过了舷窗、叶丛和栏杆。分别沿圆弧、叶面和同一行取样。
  function mend(pixels) {
    const c = Math.cos(0.102),
      s = Math.sin(0.102);
    for (let y = 537; y <= 575; y++) {
      const left = y < 562 ? 1129 : y < 572 ? 1130 : 1134;
      const right =
        y < 541
          ? 1134
          : y < 547
            ? 1142
            : y < 565
              ? 1144
              : y < 572
                ? 1143
                : 1140;
      for (let x = left - 1; x <= right + 1; x++) {
        const i = (y * W + x) * 4;
        const feather =
          (x < left || x > right ? 0.38 : 1) *
          (y === 537 || y === 575 ? 0.4 : 1);
        let sx,
          sy = y;
        if (y < 554) {
          sx = Math.round(905 + c * (x - 905) + s * (y - 341));
          sy = Math.round(341 + c * (y - 341) - s * (x - 905));
        } else if (y < 565) {
          sx = x < 1137 ? 2255 - x : 2292 - x;
        } else {
          sx = y < 572 ? x - 33 : x + 17;
        }
        const j = (sy * W + sx) * 4;
        for (let k = 0; k < 3; k++)
          pixels[i + k] = mix(pixels[i + k], pixels[j + k], feather);
      }
    }
  }

  // 灰度与原色共享一次读回。HSV 分割只用于《重构》的分色视野。
  function develop() {
    const original = surface();
    original.drawImage(image, 0, 0, W, H);
    // Restoring vision does not mend the pane.
    glassFissure(original, false);
    drawShard(original, false);
    const frame = original.getImageData(0, 0, W, H);
    const rgb = frame.data;
    mend(rgb);
    original.putImageData(frame, 0, 0, 1128, 537, 18, 39);

    const mono = original.createImageData(W, H);
    const selection = original.createImageData(W, H);
    const leaves = new Uint8ClampedArray(W * H);
    // 线性化 sRGB 后求 Rec.709 亮度，回到显示空间时略提暗部。
    const linear = Float32Array.from({ length: 256 }, (_, i) => {
      const v = i / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const tone = Uint8ClampedArray.from({ length: 4097 }, (_, i) => {
      const v = i / 4096;
      return (
        255 *
        (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) ** 0.88
      );
    });
    for (let y = 0, p = 0; y < H; y++) {
      for (let x = 0; x < W; x++, p++) {
        const i = p * 4,
          r = rgb[i],
          green = rgb[i + 1],
          b = rgb[i + 2];
        const lum =
          0.2126 * linear[r] + 0.7152 * linear[green] + 0.0722 * linear[b];
        const l = tone[Math.round(4096 * lum)];
        mono.data[i] = mono.data[i + 1] = mono.data[i + 2] = l;
        mono.data[i + 3] = 255;

        const v = Math.max(r, green, b),
          d = v - Math.min(r, green, b);
        const sat = v ? d / v : 0;
        let hue =
          d === 0
            ? 0
            : v === r
              ? (green - b) / d
              : v === green
                ? 2 + (b - r) / d
                : 4 + (r - green) / d;
        hue = hue < 0 ? 360 + hue * 60 : hue * 60;
        // 窗内的山林也有灰绿色，只有高饱和度的垂藤应当越过窗缘。
        const dist2 = (x - 905) ** 2 + (y - 342) ** 2;
        const windowMask =
          (1 - ramp(dist2, 244 ** 2, 258 ** 2)) * (1 - ramp(y, 551, 566));
        const leaf =
          ramp(hue, 51, 70) *
          (1 - ramp(hue, 137, 166)) *
          ramp(sat, 0.12 + 0.11 * windowMask, 0.32 + 0.09 * windowMask) *
          ramp(v, 15, 39);
        leaves[p] = 255 * leaf;
      }
    }

    // 保留叶片边缘，抑制暗处 JPEG 色度噪点。
    const iso = selection.data;
    for (let p = 0; p < leaves.length; p++) {
      const i = p * 4,
        l = mono.data[i];
      let f = leaves[p] / 255;
      if (p >= W && p < leaves.length - W && p % W && p % W !== W - 1) {
        f =
          (4 * leaves[p] +
            leaves[p - W] +
            leaves[p + W] +
            leaves[p - 1] +
            leaves[p + 1]) /
          2040;
      }
      const base = 4 + 0.27 * l;
      iso[i] = mix(base * 0.82, rgb[i] * 1.14 + 6, f);
      iso[i + 1] = mix(base, rgb[i + 1] * 1.36 + 24, f);
      iso[i + 2] = mix(base * 1.06, rgb[i + 2] * 1.13 + 10, f);
      iso[i + 3] = 255;
    }
    function print(data) {
      const ctx = surface();
      ctx.putImageData(data, 0, 0);
      return ctx.canvas;
    }
    return {
      gray: print(mono),
      color: original.canvas,
      isolate: print(selection),
    };
  }
  return develop();
}
