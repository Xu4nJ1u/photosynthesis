const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");
const root = path.resolve(__dirname, "..");
const read = (name) =>
  fs.readFileSync(path.join(root, "src/game", name + ".js"), "utf8");
const { shape, fitShape } = new Function(
  "const {sin,cos,hypot,abs,PI}=Math,T=PI*2;" +
    read("route") +
    read("shapes") +
    ";return {shape,fitShape}",
)();
const chapters = [2, 3, 4, 5, 6, 7],
  errors = [];
const shots = process.argv.includes("--frames");
function recognition() {
  for (const n of chapters) {
    const s = shape(n);
    for (let m = 0; m < 8; m++)
      assert.equal(!!fitShape(n, shape(m)), n === m, `${n} vs ${m}`);
    assert(
      !fitShape(n, [
        [-1, 0],
        [0, 0.1],
        [1, 0],
      ]),
    );
    assert(!fitShape(n, s.slice(0, 100)));
    assert(!fitShape(n, s.concat(s)));
    assert(
      fitShape(
        n,
        s.filter((_, i) => i % 10 === 0),
      ),
      `sparse ${n}`,
    );
    for (const start of [3, 6].includes(n) ? [0] : [0, 32, 90, 122, 161, 220]) {
      const rotated = s.slice(start, 240).concat(s.slice(0, start + 1));
      const pts = [3, 6].includes(n) ? s : rotated.slice(0, -3);
      const ink = pts.map(([x, y], i) => [
        0.92 * x + 0.04 + 0.022 * Math.sin(i * 0.26),
        0.87 * y + 0.025 * Math.cos(i * 0.14),
      ]);
      for (const dir of [ink, ink.slice().reverse()])
        assert(fitShape(n, dir), `wobble ${n}/${start}`);
    }
  }
  assert(
    !fitShape(
      7,
      shape(0).map(([x, y]) => [x, 0.73 * y]),
    ),
  );
  assert(
    fitShape(7, [
      [0, -0.2],
      [0.6, -0.72],
      [1, -0.69],
      [0.9, -0.15],
      [0.65, 0],
      [0.8, 0.35],
      [0.6, 0.68],
      [0.3, 0.55],
      [0, 0.18],
      [-0.37, 0.58],
      [-0.71, 0.61],
      [-0.78, 0.25],
      [-0.63, 0],
      [-0.96, -0.3],
      [-1, -0.7],
      [-0.57, -0.66],
      [0, -0.23],
    ]),
  );
}
async function open(browser, filename, options = {}) {
  const p = await browser.newPage({
    viewport: { width: 1120, height: 700 },
    offline: true,
    ...options,
  });
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => errors.push(e.stack));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.clock.install({ time: new Date(2026, 1, 1) });
  await p.clock.pauseAt(new Date(2026, 1, 1, 0, 1));
  await p.goto(pathToFileURL(path.join(root, filename + ".html")).href);
  await p.clock.runFor(32);
  return p;
}
async function step(p, ms, phase, stage) {
  if (ms) {
    await p.clock.fastForward(ms);
    await p.clock.runFor(32);
  }
  assert.deepEqual(errors, []);
  const state = await p
    .locator("dialog[open]")
    .evaluateAll((ds) =>
      ds.map((d) => [d.id, d.dataset.phase, Number(d.dataset.stage)]),
    );
  assert.deepEqual(state, [["journey", phase, stage]]);
}
async function frame(p, name) {
  if (shots)
    await p.screenshot({ path: path.join(root, `dist/j-${name}.png`) });
}
async function stroke(p, points, touch = false, directStage) {
  async function checkPress() {
    await step(p, 32, "draw", directStage);
    assert((await pixels(p)).black < 0.92, "the room stays visible under the pen");
  }
  if (touch) {
    const dev = await p.context().newCDPSession(p);
    for (const [i, [x, y]] of points.entries()) {
      await dev.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x, y }],
      });
      if (!i && directStage) await checkPress();
    }
    await dev.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await dev.detach();
  } else {
    await p.mouse.move(...points[0]);
    await p.mouse.down();
    if (directStage) await checkPress();
    for (const pt of points.slice(1)) await p.mouse.move(...pt);
    await p.mouse.up();
  }
}
function project(p, u, v) {
  const { width: w, height: h } = p.viewportSize(),
    s = Math.min(w / 1440, h / 900);
  return [(w - s * 1440) / 2 + u * s, (h - s * 900) / 2 + v * s];
}
const locations = [
  null,
  null,
  [636, 756],
  [377, 527],
  [630, 545],
  [929, 397],
  [1375, 432],
  [1146, 750],
];
async function until(p, phase, n, max = 20000) {
  for (let elapsed = 0; elapsed <= max; elapsed += 80) {
    const state = await p.evaluate(() => {
      const d = document.querySelector("#journey");
      return d.open ? [d.dataset.phase, +d.dataset.stage] : null;
    });
    if (state && state[0] === phase && state[1] === n) {
      await p.clock.runFor(24);
      return;
    }
    await p.clock.fastForward(80);
    await p.clock.runFor(16);
  }
  throw Error(`journey did not reach ${phase} at stage ${n}`);
}
async function discover(p, n, touch, site = locations[n]) {
  const pt = project(p, ...site);
  if (touch) await p.touchscreen.tap(...pt);
  else await p.mouse.click(...pt);
  await p.clock.runFor(32);
  const state = await p.evaluate(() => {
    const d = document.querySelector("#journey");
    return {
      phase: d.dataset.phase,
      found: d.dataset.found,
      stage: +d.dataset.stage,
    };
  });
  assert.equal(state.stage, n);
  assert(["closing", "draw"].includes(state.phase), JSON.stringify(state));
  assert.equal(state.found, "true", `find ${n} at ${site}`);
}
// Independent measurements of the prop positions, including the last
// collected spiral (the middle arc of the vine, given our 0,2,1 order).
const target = [
  null,
  null,
  [636, 756, 74],
  [377.5, 527.5, (115 * 120) / 264],
  [630, 545, 32],
  [929, 397, 208],
  [736.63, 290.22, 75.16],
  [1146, 750, 94],
];
// The slanted leaf in the room is independent of the canonical fitShape(4) fixture.
const leaf = [
  [656, 531], [647, 528], [638, 528], [630, 530], [620, 537], [614, 544],
  [610, 554], [604, 570], [613, 564], [627, 558], [642, 548], [653, 539],
  [656, 531],
];
function leafInk(p, fromTip, reverse) {
  const start = fromTip ? 7 : 0;
  const points = leaf.slice(start, -1).concat(leaf.slice(0, start + 1));
  if (reverse) points.reverse();
  return points.map(([u, v]) => project(p, u, v));
}
async function wheelAtClue(p, n, deltaY) {
  const [clientX, clientY] = project(p, ...locations[n]);
  await p.dispatchEvent("#field", "wheel", { deltaY, clientX, clientY });
}
async function fieldZoom(p) {
  return Number(await p.getAttribute("#field", "data-zoom"));
}
function ink(p, n, which = n) {
  const { width: w, height: h } = p.viewportSize();
  const [u, v, r] = target[n];
  const R = r * Math.min(w / 1440, h / 900),
    [x, y] = project(p, u, v);
  const list = shape(which)
    .filter((_, i) => i % 6 === 0)
    .map(([a, b], i) => [
      x + R * (a + 0.026 * Math.sin(i)),
      y + R * (b + 0.025 * Math.cos(0.67 * i)),
    ]);
  return n % 2 ? list.reverse() : list;
}
async function pixels(p) {
  return p.locator("#field").evaluate((c) => {
    const ctx = c.getContext("2d"),
      w = c.width,
      h = c.height,
      d = ctx.getImageData(0, 0, w, h).data;
    const drawing = c.closest("dialog").dataset.phase === "draw";
    const scale = Math.min(w / 1440, h / 900),
      left = (w - scale * 1440) / 2,
      top = (h - scale * 900) / 2;
    let color = 0,
      green = 0,
      gray = 0,
      count = 0,
      black = 0;
    for (let y = 0; y < h; y += 3)
      for (let x = 0; x < w; x += 3) {
        if (!drawing && (x < left || x >= w - left || y < top || y >= h - top))
          continue;
        const i = (y * w + x) * 4,
          r = d[i],
          g = d[i + 1],
          b = d[i + 2];
        count++;
        if (Math.max(r, g, b) - Math.min(r, g, b) > 12) color++;
        if (g > r + 15 && g > b + 15) green++;
        if (!r && !g && !b) black++;
        if (r > 40 && r < 215) gray++;
      }
    return {
      color: color / count,
      green: green / count,
      gray: gray / count,
      black: black / count,
    };
  });
}
// Sample every pixel inside the small leaf, even in the portrait viewport.
async function leafGreen(p) {
  return p.locator("#field").evaluate((c, outline) => {
    const ctx = c.getContext("2d"), s = Math.min(c.width / 1440, c.height / 900);
    const path = new Path2D();
    for (const [u, v] of outline)
      path.lineTo(c.width / 2 + (u - 720) * s, c.height / 2 + (v - 450) * s);
    const x0 = Math.floor(c.width / 2 - 116 * s), y0 = Math.floor(c.height / 2 + 78 * s),
      w = Math.ceil(52 * s) + 1, h = Math.ceil(42 * s) + 1,
      data = ctx.getImageData(x0, y0, w, h).data;
    let green = 0, count = 0;
    ctx.save();
    ctx.resetTransform();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!ctx.isPointInPath(path, x0 + x + 0.5, y0 + y + 0.5)) continue;
        const i = 4 * (y * w + x);
        count++;
        if (data[i + 1] > Math.max(data[i], data[i + 2]) + 8) green++;
      }
    ctx.restore();
    return green / count;
  }, leaf);
}
// Compare the same patches before and after the wave in room coordinates.
async function leafScene(p) {
  return p.locator("#field").evaluate((c) => {
    const ctx = c.getContext("2d"), s = Math.min(c.width / 1440, c.height / 900);
    function chroma(u, v, size) {
      const w = Math.round(size * s),
        x = Math.round(c.width / 2 + (u - 720) * s - w / 2),
        y = Math.round(c.height / 2 + (v - 450) * s - w / 2),
        data = ctx.getImageData(x, y, w, w).data;
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        sum += Math.max(r, g, b) - Math.min(r, g, b);
      }
      return sum / (w * w);
    }
    return {
      near: chroma(606, 388, 32), // Amber light on the mechanical arm
      far: chroma(1384, 170, 20), // Copper pipe at the right edge
      flight: chroma(929, 397, 48), // Butterfly's arrival at the window
    };
  });
}
async function revealLeaf(p, reduced) {
  // Relative to the first reveal frame. step() includes 32 ms of rendering.
  let elapsed = 0;
  async function at(ms, phase = "reveal") {
    await step(p, ms - elapsed - 32, phase, 4);
    elapsed = ms;
  }
  const duration = reduced ? 3000 : 7800;
  if (!reduced) {
    await wheelAtClue(p, 4, -200);
    await at(240);
    assert((await fieldZoom(p)) > 1, "wheel zooms during leaf reveal");
    await p.keyboard.press("0");
  }
  // Reduced motion compresses the same reveal into three seconds.
  await at(reduced ? 400 : 1050);
  assert.equal(await fieldZoom(p), 1, "overview during reveal");
  const blade = await leafGreen(p), wave = await leafScene(p);
  assert(blade > 0.25, `green leaf behind the wave: ${blade}`);
  assert(wave.near > 20 && wave.far < 1, JSON.stringify(wave));
  if (!reduced) await frame(p, "leaf-wave");

  await at(reduced ? 1400 : 3600);
  const full = await leafScene(p), room = await pixels(p);
  assert(room.color > 0.42 && full.far > 10, JSON.stringify({ full, room }));
  assert(Math.abs(wave.near - full.near) < 3, JSON.stringify({ wave, full }));
  if (!reduced) await frame(p, "leaf-color");

  await at(duration - 150);
  const held = await pixels(p), arrival = await leafScene(p);
  assert(Math.abs(held.color - room.color) < 0.015, JSON.stringify({ room, held }));
  assert(arrival.flight > full.flight + 1, JSON.stringify({ full, arrival }));
  await at(duration + 90, "done");
}
// Sample the glass in room coordinates. Zoom is anchored at its centre.
async function television(p, zoom = 1) {
  return p.locator("#field").evaluate((c, { pose: [u, v, r], zoom }) => {
    const fit = Math.min(c.width / 1440, c.height / 900),
      s = fit * zoom,
      cx = c.width / 2 + (u - 720) * fit,
      cy = c.height / 2 + (v - 450) * fit,
      left = Math.floor(cx - 50 * s), top = Math.floor(cy - 36 * s),
      w = Math.ceil(100 * s), h = Math.ceil(72 * s),
      data = c.getContext("2d").getImageData(left, top, w, h).data;
    let noise = 0, count = 0;
    const signal = [0, 0, 0], area = [0, 0, 0];
    for (let y = 0; y < h; y++) {
      const dy = (top + y + 0.5 - cy) / s;
      for (let x = 0; x < w - 1; x++) {
        const dx = (left + x + 0.5 - cx) / s, i = 4 * (y * w + x);
        // Adjacent screen pixels catch enlarged grain. Stay clear of the trace.
        if (Math.abs(dy) > 26) {
          noise += Math.abs(data[i] - data[i + 4]);
          count++;
        }
        // Each crest and the trough should outshine the opposite side of the glass.
        for (let k = 0; k < 3; k++) {
          if (Math.abs(dx - (k - 1) * 2 * r / 3) > 6) continue;
          const peak = (k === 1 ? 1 : -1) * 0.39 * r;
          if (Math.abs(dy - peak) > 2.5) continue;
          const opposite = Math.round(2 * (cy - top) - 1 - y);
          signal[k] += data[i] - data[4 * (opposite * w + x)];
          area[k]++;
        }
      }
    }
    return {
      samples: +c.closest("dialog").dataset.samples,
      noise: noise / count,
      contrast: signal.map((value, k) => value / area[k]),
    };
  }, { pose: target[3], zoom });
}
async function checkSnow(p, zoom, reduced = false) {
  const [clientX, clientY] = project(p, ...target[3]);
  // Sample above the trace and on the dark foliage left of the TV, clear of the brush.
  const snow = () => p.locator("#field").evaluate((c, [x, y, zoom]) => {
    const rect = c.getBoundingClientRect(),
      sx = c.width / rect.width, sy = c.height / rect.height,
      scale = zoom * Math.min(rect.width / 1440, rect.height / 900);
    function patch(dx, dy) {
      const { data } = c.getContext("2d").getImageData(
        Math.round((x - rect.left + dx * scale) * sx),
        Math.round((y - rect.top + dy * scale) * sy),
        Math.round(48 * scale * sx), Math.round(8 * scale * sy),
      );
      // Stage 3 is grayscale, so each channel equals luma.
      return Array.from({ length: data.length / 4 }, (_, i) => data[4 * i]);
    }
    return [patch(-24, -36), patch(-125, 18)];
  }, [clientX, clientY, zoom]);
  let before = await snow(), changes = 0;
  // 192 ms spans four or five shared 24 Hz ticks, regardless of start phase.
  for (let i = 0; i < 12; i++) {
    await p.clock.runFor(16);
    const after = await snow();
    const [crt, background] = after.map((patch, k) =>
      patch.reduce((sum, v, j) => sum + Math.abs(v - before[k][j]), 0) / patch.length,
    );
    before = after;
    if (crt < 1 && background < 1) continue;
    const live = reduced
      ? crt > 1 && crt < 18 && background > 1 && background < 12
      : crt > 5 && background > 2;
    assert(live, JSON.stringify({ zoom, reduced, crt, background }));
    changes++;
  }
  assert(changes === 4 || changes === 5, JSON.stringify({ zoom, changes }));
}
async function settleTelevision(p, touch) {
  const early = await television(p);
  assert(early.samples >= 1 && early.samples < 10, JSON.stringify(early));
  for (let i = 0; i < 7; i++) {
    if (!touch) await p.mouse.move(...project(p, 540 + 90 * i, 310));
    await step(p, 480, "observe", 3);
  }
  const steady = await television(p);
  assert(steady.samples >= 40 && steady.samples <= 46, JSON.stringify(steady));
  assert(steady.contrast.every((v) => v > 10), JSON.stringify(steady));
  await frame(p, touch ? "narrow-signal" : "wide-signal");
  await checkSnow(p, 1, touch);
  if (touch) return;
  const [clientX, clientY] = project(p, ...target[3]);
  await p.dispatchEvent("#field", "wheel", { deltaY: -500, clientX, clientY });
  const zoom = 1.2 ** 5;
  await p.clock.runFor(32);
  await checkSnow(p, zoom);
  await step(p, 180, "observe", 3);
  const moving = await television(p, zoom);
  assert(moving.samples >= 1 && moving.samples < steady.samples / 2, JSON.stringify(moving));
  await step(p, 3550, "observe", 3);
  const close = await television(p, zoom);
  assert.equal(close.samples, 46, JSON.stringify(close));
  assert(
    close.contrast.every((v, i) => v > 10 && v > moving.contrast[i]),
    JSON.stringify({ moving, close }),
  );
  for (const view of [early, moving, close])
    assert(
      Math.abs(view.noise / steady.noise - 1) < 0.2,
      JSON.stringify({ view, steady }),
    );
  await checkSnow(p, zoom);
  await frame(p, "zoom-signal");
  await pan(p, [[550, 300], [620, 350]]);
  await step(p, 400, "observe", 3);
  const moved = Number(await p.getAttribute("#journey", "data-samples"));
  assert(moved >= 1 && moved < close.samples / 2, `pan: ${moved}`);
  await p.keyboard.press("0");
  await step(p, 400, "observe", 3);
}
// Sample both lobes in room coordinates. The moving wing centroids can fall
// either side of the ideal path, while the still arcs sit on the path itself.
async function lightTrail(p, radius = 0) {
  return p.locator("#field").evaluate((c, { pose: [u, v, r], path, radius }) => {
    const s = Math.min(c.width / 1440, c.height / 900),
      cx = c.width / 2 + (u - 720) * s, cy = c.height / 2 + (v - 450) * s,
      pad = Math.round(radius * s), w = Math.ceil(r * s) + pad + 1,
      h = Math.ceil(r * s / 2) + pad + 1,
      left = Math.floor(cx) - w, top = Math.floor(cy) - h,
      data = c.getContext("2d").getImageData(left, top, 2 * w, 2 * h).data;
    return path.map(([a, b]) => {
      const x = Math.floor(cx + a * r * s) - left,
        y = Math.floor(cy + b * r * s) - top, patch = [];
      for (let j = y - pad; j <= y + pad; j += 2)
        for (let i = x - pad; i <= x + pad; i += 2) {
          const k = 4 * (j * 2 * w + i);
          patch.push(data[k] + data[k + 1] + data[k + 2]);
        }
      return patch;
    });
  }, { pose: target[5], path: shape(5).slice(0, -1), radius });
}
function litSections(lit, clear) {
  return lit.flatMap((patch, i) =>
    patch.some((value, j) => value - clear[i][j] > 75) ? [i] : [],
  );
}
async function checkFlight(p, reduced) {
  const still = reduced && await lightTrail(p);
  // Frame differencing needs consecutive frames. The flight may already be
  // 2.4 seconds into its cycle when arriving from the leaf.
  await p.clock.runFor(1200);
  await step(p, 0, "observe", 5);
  if (reduced) {
    assert.deepEqual(await lightTrail(p), still, "the broken arcs stay still");
    return still;
  }
  const count = () => p.locator("#journey").evaluate((d) => +d.dataset.trail);
  const samples = await count(), lit = await lightTrail(p, 14);
  assert(samples > 6, `flight samples before any click: ${samples}`);
  await frame(p, "flight");
  await wheelAtClue(p, 5, -200);
  await p.clock.runFor(16);
  assert((await fieldZoom(p)) > 1);
  assert.equal(await count(), 0, "first zoomed frame establishes a new baseline");
  await p.keyboard.press("0");
  await p.clock.runFor(16);
  assert.equal(await fieldZoom(p), 1);
  assert.equal(await count(), 0);
  // Compare the same view just 32 ms apart. A short trail should light an
  // extended part of one loop, beyond the few patches touched by the wings.
  const bright = litSections(lit, await lightTrail(p, 14));
  const away = bright.filter((i) => Math.abs(shape(5)[i][0]) > 0.35);
  assert(away.length > 12 && bright.length < 120, `trail sections: ${bright}`);
  await p.clock.runFor(640);
  assert((await count()) > 3, "tracking resumes after zoom");
}
async function pinchFlight(p) {
  const session = await p.context().newCDPSession(p);
  const touch = (type, points) => session.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map(([x, y], id) => ({ id, x, y })),
  });
  const [x, y] = project(p, ...locations[5]);
  await touch("touchStart", [[x, y]]);
  await touch("touchMove", [[x - 30, y]]);
  await step(p, 32, "draw", 5);
  await touch("touchStart", [[x - 30, y], [x + 30, y]]);
  await step(p, 0, "observe", 5);
  await touch("touchMove", [[x - 50, y], [x + 50, y]]);
  await touch("touchEnd", []);
  await session.detach();
  await step(p, 32, "observe", 5);
  assert((await fieldZoom(p)) > 1.4, "second finger takes over the stroke");
  await p.keyboard.press("0");
  assert.equal(await fieldZoom(p), 1);
}
async function pupil(p) {
  return p.locator("#field").evaluate((c) => {
    const data = c.getContext("2d").getImageData(510, 200, 100, 100).data;
    let total = 0;
    for (let i = 0; i < data.length; i += 4) total += data[i] - data[i + 2];
    return total / 10000;
  });
}
async function opening(p) {
  await stroke(
    p,
    Array.from({ length: 49 }, (_, i) => [
      560 + 187 * Math.cos((i * Math.PI) / 24),
      326 + 187 * Math.sin((i * Math.PI) / 24),
    ]),
  );
  await p.clock.fastForward(8100);
  await p.clock.runFor(48);
  assert.equal(await p.getAttribute("#boundary", "data-phase"), "observe");
  assert(await p.isHidden("#toBoundary"));
  assert.equal(
    await p.locator("#boundary .roomTools, #retryBoundary").count(),
    0,
  );
  await stroke(p, [
    project(p, 1066, 150),
    project(p, 918, 224),
    project(p, 986, 308),
    project(p, 810, 445),
  ]);
  // Times from release, including the frames used to render each transition.
  let elapsed = 0;
  for (const [ms, phase] of [
    [1400, "snap"],
    [1500, "reveal"],
    [5000, "reveal"],
    [5950, "reveal"],
    [6100, "edges"],
    [15400, "edges"],
  ]) {
    await p.clock.fastForward(ms - elapsed - 32);
    await p.clock.runFor(32);
    assert.equal(
      await p.getAttribute("#boundary", "data-phase"),
      phase,
      `${ms} ms`,
    );
    elapsed = ms;
  }
  assert(await p.isHidden("#journeyForward"));
  await p.clock.fastForward(400);
  await p.clock.runFor(48);
  assert(await p.isHidden("#boundary"));
  await step(p, 0, "observe", 2);
}
async function memoryTrial(p, n, touch) {
  const press = (sel) => (touch ? p.tap(sel) : p.click(sel));
  if (n === 6 && !touch) await frame(p, "snow");
  if (n === 6) {
    for (const [m, bits] of [
      [0, 1],
      [2, 5],
      [1, 7],
    ]) {
      if (m) {
        await press(`#jModes button:nth-child(${m + 1})`);
        await step(p, 140, "observe", n);
        assert.equal(await p.getAttribute("#journey", "data-found"), "false");
      }
      const site = m === 0 ? locations[6] : m === 1 ? [715, 302] : [94, 445];
      await discover(p, n, touch, site);
      assert.equal(
        await p.getAttribute("#journey", "data-stored"),
        String(bits),
      );
      await until(p, "draw", n, 2500);
      if (bits !== 7) {
        assert((await pixels(p)).black > 0.92, `glimpse ${bits}`);
        // Even a complete spiral cannot be accepted before all three parts exist.
        await stroke(p, ink(p, n), touch);
        await p.clock.runFor(32);
        assert.equal(await p.getAttribute("#journey", "data-phase"), "draw");
        await until(p, "observe", n, 5000);
        assert.equal(
          await p.getAttribute("#journey", "data-stored"),
          String(bits),
        );
        continue;
      }
    }
  } else {
    await discover(p, n, touch);
    await until(p, "draw", n, 2500);
  }
  const dark = (await pixels(p)).black;
  assert(dark > 0.92, `closed stage ${n} black=${dark}`);
  if (!touch) await frame(p, "ink-" + n);
  await stroke(
    p,
    n === 7
      ? ink(p, n, 5)
      : [
          [120, 230],
          [195, 245],
          [260, 230],
        ],
    touch,
  );
  await step(p, 800, "draw", n);
  if (n === 6)
    assert.equal(await p.getAttribute("#journey", "data-stored"), "7");
}
async function play(p, n, touch = false, story = false) {
  await step(p, n === 5 ? 0 : 80, "observe", n);
  const stillArcs = n === 5 && await checkFlight(p, touch);
  if (n === 5 && touch) await pinchFlight(p);
  const before = await pixels(p);
  assert(before.black < 0.97);
  assert.equal(await p.getAttribute("#journey", "data-found"), "false");
  await frame(p, (touch ? "narrow-" : "wide-") + n);
  if (n === 4) {
    assert(before.color < 0.001);
    assert.equal(await leafGreen(p), 0, "the leaf starts gray");
  }
  if (n === 3) await settleTelevision(p, touch);
  assert.equal(await p.locator("#jEye").count(), 0);
  assert.equal(await p.locator("#jNext").count(), 0);
  // Clicking elsewhere leaves the eyes open and grants no fragment.
  const wrong = project(p, 888, 227);
  if (touch) await p.touchscreen.tap(...wrong);
  else await p.mouse.click(...wrong);
  await step(p, 900, "observe", n);
  assert.equal(await p.getAttribute("#journey", "data-found"), "false");
  assert.equal(await p.getAttribute("#journey", "data-stored"), "0");
  const direct = n >= 2 && n <= 5;
  if (direct) {
    // A tap on the clue or a circle over it returns to the room without a hint.
    const clue = project(p, ...locations[n]);
    if (touch) await p.touchscreen.tap(...clue);
    else await p.mouse.click(...clue);
    await step(p, 80, "observe", n);
    assert.equal(await p.textContent("#jWhisper"), "");
    await stroke(p, ink(p, n, 0), touch, n);
    await step(p, 0, "observe", n);
    await step(p, 800, "observe", n);
    assert.equal(await p.getAttribute("#journey", "data-found"), "false");
    assert.equal(await p.textContent("#jWhisper"), "");
    await step(p, 5000, "observe", n);
    assert.equal(await p.textContent("#jWhisper"), "");
    let points = n === 4 ? leafInk(p, touch, touch) : ink(p, n);
    if (n === 4 && !touch) {
      await wheelAtClue(p, n, -500);
      await step(p, 80, "observe", n);
      const zoom = await fieldZoom(p), [cx, cy] = clue;
      assert(zoom > 2, "magnify the small leaf before tracing");
      points = points.map(([x, y]) => [cx + (x - cx) * zoom, cy + (y - cy) * zoom]);
    }
    await stroke(p, points, touch, n);
    await step(p, 0, "snap", n);
    if (n === 4 && !touch) {
      assert((await fieldZoom(p)) > 2, "release keeps the close-up");
      await wheelAtClue(p, n, 500);
    }
    if (n === 5 && !touch) {
      await wheelAtClue(p, n, -200);
      assert((await fieldZoom(p)) > 1, "wheel works immediately after release");
    }
    await step(p, 1360, "snap", n);
    if (n === 4 && !touch)
      assert.equal(await fieldZoom(p), 1, "wheel pulls back during snap");
  } else {
    await memoryTrial(p, n, touch);
    await stroke(p, ink(p, n), touch);
    await step(p, 450, "snap", n);
  }
  // The leaf already tested pulling back in snap. Reverse the order elsewhere.
  const zoomInSnap = !touch && n !== 4;
  if (zoomInSnap && n !== 5) await wheelAtClue(p, n, -200);
  await step(p, direct ? 100 : 1000, "reveal", n);
  if (zoomInSnap) {
    assert((await fieldZoom(p)) > 1, `zoom carries through snap at stage ${n}`);
    await wheelAtClue(p, n, 200);
    await p.clock.runFor(32);
    assert.equal(await fieldZoom(p), 1, `wheel pulls back during reveal at stage ${n}`);
  }
  if (n === 4) await revealLeaf(p, touch);
  else if (direct) {
    if (n === 5 && !touch) {
      await step(p, 1350, "reveal", n);
      await frame(p, "echo");
      await step(p, 2000 - 32, "reveal", n);
    } else await step(p, touch ? 1300 : 3350, "reveal", n);
    await step(p, 250, "done", n);
  }
  if (n === 7 && !touch) {
    await step(p, 5500, "reveal", n);
    await frame(p, "approach");
  }
  if (n < 7) {
    await until(p, "done", n, 16000);
    const after = await pixels(p);
    if (n === 2 || n === 3)
      assert(after.color < 0.003 && after.gray > 0.32, JSON.stringify(after));
    if (n === 4 || n === 5) assert(after.color > 0.42);
    if (stillArcs) {
      // Once repaired, the same stationary scene has no guide. Look for
      // separated lit sections on both lobes, leaving gaps to infer the path.
      const bright = litSections(stillArcs, await lightTrail(p));
      for (const start of [0, 120]) {
        const hits = bright.filter((i) => i >= start && i < start + 120);
        assert(hits.length > 12 && hits.length < 95, `static arcs: ${hits}`);
        assert(hits.some((i, j) => j > 0 && i - hits[j - 1] > 6), `arc gaps: ${hits}`);
      }
    }
    if (n === 6)
      assert.equal(await p.textContent("#jWhisper"), "行动系统 · 离线");
    if (!touch) await frame(p, "done-" + n);
    // No manual chapter selection: the repair leads directly to the next stage.
    if (n === 4) {
      await step(p, 2150, "done", n);
      if(story){
        await p.clock.fastForward(220);
        await p.clock.runFor(48);
        assert.equal(await p.isVisible('#journey'),false);
        assert.equal(await p.getAttribute('#play','data-phase'),'observe');
      } else await step(p, 220, "observe", 5);
    } else if (n === 5) {
      if (touch) await step(p, 2600, "done", 5);
      else {
        await step(p, 3240, "done", 5);
        // The wings enter the near plane without zooming the room camera.
        assert.equal(await fieldZoom(p), 1);
        const orange = await p.locator('#field').evaluate(c => {
          const data = c.getContext('2d').getImageData(c.width/2-110,c.height/2-110,220,220).data;
          let pixels = 0;
          for (let i=0; i<data.length; i+=4)
            if (data[i]>170 && data[i]-data[i+2]>100) pixels++;
          return pixels;
        });
        assert(orange > 1500, `near wings: ${orange}`);
        await step(p, 2460, "done", 5);
      }
      await until(p, "observe", 6, 500);
    } else {
      if (direct) await step(p, 2750, "done", n);
      await until(p, "observe", n + 1, direct ? 500 : 5000);
    }
    assert.equal(await p.locator("#jNext").count(), 0);
    return;
  }
  await until(p, "mirror", n, 17000);
  const { width: w, height: h } = p.viewportSize();
  const line = (y) => [
    [w * 0.11, h * y],
    [w * 0.89, h * y],
  ];
  if (!touch) await frame(p, "dust");
  const dusty = touch ? 0 : await pupil(p);
  await stroke(p, line(0.34), touch);
  await step(p, 400, "mirror", n);
  if (!touch) {
    const wiped = await pupil(p);
    assert(wiped > dusty + 8);
    await frame(p, "wipe");
    await p.setViewportSize({ width: 1118, height: 700 });
    await p.clock.runFor(90);
    await p.setViewportSize({ width: 1120, height: 700 });
    await p.clock.runFor(90);
    assert(Math.abs((await pupil(p)) - wiped) < 5, "wipe survives resize");
  }
  for (const y of [0.47, 0.59, 0.71, 0.21, 0.82])
    await stroke(p, line(y), touch);
  await step(p, 180, "ending", n);
  await step(p, 2520, "ending", n);
  await frame(p, touch ? "mobile-portrait" : "portrait");
  const opened = touch ? 0 : await pupil(p);
  await step(p, 805, "ending", n);
  if (!touch) {
    await frame(p, "blink");
    assert((await pupil(p)) < opened - 10);
  }
  await step(p, 4500, "done", n);
  assert.equal(await p.textContent("#jWhisper"), "我看见了。");
  assert.equal(await p.locator("#jNext").count(), 0);
  // Only after the final caption appears does a tiny diode on the left mirror
  // frame begin the second Morse stream; holding it opens the hidden letter.
  const rim = Math.min(w, h) * 0.037,
    W = Math.min(w - 2 * rim, h * 1.53),
    left = w / 2 - W / 2,
    lx = left - rim * 0.5,
    ly = rim + (h - 2 * rim) * 0.32;
  assert(
    (await p.evaluate(() => document.querySelector("#lightLetter").open)) ===
      false,
  );
  await p.locator("#field").focus();
  await p.keyboard.down("Enter");
  await p.clock.fastForward(450);
  await p.keyboard.up("Enter");
  await p.clock.runFor(40);
  assert.equal(
    await p.evaluate(() => document.querySelector("#lightLetter").open),
    false,
    "short hold must not open the letter",
  );
  await p.keyboard.down("Enter");
  await p.clock.fastForward(1250);
  await p.keyboard.up("Enter");
  await p.clock.runFor(60);
  assert.equal(
    await p.evaluate(() => document.querySelector("#lightLetter").open),
    true,
    "final mirror signal lamp opens the letter",
  );
  const letterText = fs
    .readFileSync(path.join(root, "src/game/letter.txt"), "utf8")
    .trim()
    .replaceAll("\r\n", "\n");
  assert.equal(
    await p
      .locator("#lightLetter p")
      .evaluateAll((ps) => ps.map((x) => x.textContent).join("\n\n")),
    letterText,
  );
  await p.click("#foldLetter");
  await p.clock.runFor(40);
  assert.equal(
    await p.evaluate(() => document.querySelector("#lightLetter").open),
    false,
  );
  assert.equal(await p.locator("#jAgain,#jReturn").count(), 0);
  await p.keyboard.press("Escape");
  if (touch) await step(p, 50, "observe", 7);
  else assert(await p.isVisible("#awakening"));
}
// Sample stationary room edges above the moving water and the brush.
async function roomEdges(p) {
  return p.locator("#field").evaluate((c) => {
    const w = c.width,
      h = Math.floor(c.height / 3),
      d = c.getContext("2d").getImageData(0, 0, w, h).data,
      samples = [];
    for (let y = 0; y < h; y += 8)
      for (let x = 0; x < w; x += 8) {
        // This magnified crop includes the flexing tip and growing drop near
        // (464,128). Sample the fixed walls on either side, not the vine.
        if (x < w * 0.35 || x > w * 0.68) samples.push(d[4 * (y * w + x)]);
      }
    return samples;
  });
}
async function pan(p, [a, b]) {
  await p.mouse.move(...a);
  await p.mouse.down({ button: "right" });
  await p.mouse.move(...b);
  await p.mouse.up({ button: "right" });
}
async function exploreRoom(b) {
  const p = await open(b, "dist/chapter-2");
  const { width: w, height: h } = p.viewportSize(),
    s0 = Math.min(w / 1440, h / 900),
    center = project(p, 636, 756);
  await pan(p, [
    [400, 300],
    [510, 370],
  ]);
  await step(p, 120, "observe", 2);
  assert.equal(await p.locator("#journey .roomTools").count(), 0);
  assert.equal(await p.getAttribute("#journey", "data-found"), "false");
  const zoom = 1.2 ** 5,
    scale = s0 * zoom;
  await p.dispatchEvent("#field", "wheel", {
    deltaY: -500,
    clientX: center[0],
    clientY: center[1],
  });
  await pan(p, [
    [540, 390],
    [582, 280],
  ]);
  await step(p, 100, "observe", 2);
  // Wheel anchored at the pool, then a (+42, -110) drag.
  const u0 = 720 + (center[0] - w / 2) / s0,
    v0 = 450 + (center[1] - h / 2) / s0,
    u1 = u0 + (w / 2 - center[0]) / scale,
    v1 = v0 + (h / 2 - center[1]) / scale,
    // The 12px drag over the clue also pans the view by (-12, -8).
    ox = w / 2 - u1 * scale + 42 - 12,
    oy = h / 2 - v1 * scale - 110 - 8;
  const onScreen = ([u, v]) => [ox + u * scale, oy + v * scale];
  const clueScreen = [
    onScreen([636, 756])[0] + 12,
    onScreen([636, 756])[1] + 8,
  ];
  await pan(p, [clueScreen, [clueScreen[0] - 12, clueScreen[1] - 8]]);
  await step(p, 120, "observe", 2);
  assert.equal(await p.getAttribute("#journey", "data-found"), "false");
  const edges = await roomEdges(p);
  assert(edges.some((value) => value > 40), "room edges visible");
  async function checkLockedRoom(message) {
    const current = await roomEdges(p);
    assert.equal(current.length, edges.length, message);
    // Before the reveal, screen grain adds at most six levels per pixel.
    assert(current.every((v, i) => Math.abs(v - edges[i]) <= 6), message);
  }
  const radius = 74;
  const corners = [
    [-1, 0],
    [0, -0.73],
    [1, 0],
    [0, 0.73],
  ].map(([a, b]) => onScreen([636 + a * radius, 756 + b * radius]));
  await p.mouse.move(...corners[0]);
  await p.mouse.down();
  await step(p, 32, "draw", 2);
  await p.mouse.move(...corners[1]);
  await step(p, 120, "draw", 2);
  await checkLockedRoom("drawing keeps the room visible");
  await frame(p, "explore-draw");
  await p.dispatchEvent("#field", "wheel", {
    deltaY: -300,
    clientX: 400,
    clientY: 300,
  });
  await p.keyboard.press("0");
  await step(p, 80, "draw", 2);
  await checkLockedRoom("wheel and reset locked during ink");
  for (const pt of [corners[2], corners[3], corners[0]]) await p.mouse.move(...pt);
  await step(p, 0, "draw", 2);
  await p.mouse.up();
  await step(p, 0, "snap", 2);
  await step(p, 1360, "snap", 2);
  await step(p, 100, "reveal", 2);
  await p.close();
  console.log("Magnified pool: direct diamond stroke and locked camera passed");
}
async function verify(b) {
  await exploreRoom(b);
  const full = await open(b, "dist/legacy");
  await opening(full);
  for (const n of chapters) await play(full, n);
  await full.close();
  const mobile = await open(b, "dist/chapter-2", {
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  for (const n of chapters) await play(mobile, n, true);
  await mobile.close();
  for (const n of chapters) {
    const p = await open(b, `dist/chapter-${n}`, {
      viewport:
        n % 2 ? { width: 844, height: 390 } : { width: 1536, height: 480 },
    });
    await step(p, 810, "observe", n);
    for (const size of [
      { width: 1536, height: 480 },
      { width: 375, height: 812 },
      { width: 844, height: 390 },
    ]) {
      await p.setViewportSize(size);
      await p.clock.runFor(90);
      const bounds = () =>
        p.locator("#field").evaluate((c) => {
          const w = c.width,
            h = c.height,
            s = Math.min(w / 1440, h / 900),
            l = (w - 1440 * s) / 2,
            t = (h - 900 * s) / 2;
          const data = c.getContext("2d").getImageData(0, 0, w, h).data;
          let outside = 0,
            corners = [0, 0, 0, 0];
          for (let y = 0; y < h; y += 2)
            for (let x = 0; x < w; x += 2) {
              const i = 4 * (y * w + x);
              if (!data[i] && !data[i + 1] && !data[i + 2]) continue;
              if (x < l - 1 || x > w - l + 1 || y < t - 1 || y > h - t + 1)
                outside++;
              if (
                Math.min(x - l, w - l - x) < 15 &&
                Math.min(y - t, h - t - y) < 15
              )
                corners[Number(x > w / 2) + 2 * Number(y > h / 2)]++;
            }
          return { outside, corners };
        });
      await p.keyboard.press("0");
      await p.clock.runFor(64);
      const overview = await bounds();
      assert.equal(overview.outside, 0);
      assert(overview.corners.every((v) => v > 12));
      await p.dispatchEvent("#field", "wheel", {
        deltaY: -100,
        clientX: size.width / 2,
        clientY: size.height / 2,
      });
      await p.clock.runFor(64);
      await pan(p, [project(p, 830, 195), project(p, 540, 245)]);
      await p.clock.runFor(70);
      const { outside } = await bounds();
      assert.equal(outside, 0, `zoomed view bleeds outside padding ${n}`);
    }
    assert.equal(await p.locator("#jEye, #jNext").count(), 0);
    if (n === 3) {
      // No discovery tap or minimum exposure is required to score the wave.
      await p.keyboard.press("0");
      await step(p, 400, "observe", 3);
      const { samples } = await television(p);
      assert(samples >= 1 && samples < 10, `fresh exposure: ${samples}`);
      await stroke(p, ink(p, 3).reverse(), false, 3);
      await step(p, 0, "snap", 3);
      // The chapter change restores the overview. Draw immediately from the tip.
      await until(p, "observe", 4);
      await stroke(p, leafInk(p, true, false), false, 4);
      await step(p, 0, "snap", 4);
    }
    if (n === 4) {
      // Reverse from the stem with no clue tap, completing both directions at each end.
      await p.keyboard.press("0");
      await step(p, 100, "observe", 4);
      await stroke(p, leafInk(p, false, true), false, 4);
      await step(p, 0, "snap", 4);
    }
    if (n === 5) {
      // Opposite direction to the full journey, with no discovery tap or warm-up.
      await p.keyboard.press("0");
      await stroke(p, ink(p, 5).reverse(), false, 5);
      await step(p, 0, "snap", 5);
    }
    await p.close();
  }
  if (process.argv.includes("--handbook")) {
    const p = await open(b, "光合作用·关卡手册");
    for (const n of chapters) {
      await p.click(`[data-i="${n}"]`);
      await p.fill("#note", `test ${n}`);
      await p.click("#playMore");
      await step(p, 120, "observe", n);
      await p.keyboard.press("Escape");
      await p.clock.runFor(48);
      assert(await p.isHidden("#journey"));
      assert.equal(await p.inputValue("#note"), `test ${n}`);
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Journey passed: eight chapters, touch, vision, fragments, mirror, replay",
  );
}
module.exports = {opening, play};
if (require.main === module) (async () => {
  recognition();
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  try {
    await verify(b);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e, errors);
  process.exitCode = 1;
});
