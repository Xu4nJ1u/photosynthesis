const { chromium } = require("playwright-core");
const fs = require("fs"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");
const handbookMode = process.argv.includes("--handbook");
process.chdir(
  require("node:path").resolve(
    __dirname,
    "..",
    handbookMode ? "关卡设计" : "dist",
  ),
);
const file = (name) => pathToFileURL("../" + name + ".html").href;
const { lamps, fitRoute } = new Function(
  fs.readFileSync("../src/game/route.js", "utf8") + "\nreturn {lamps,fitRoute}",
)();
const [A, B, C, D] = lamps;
for (const path of [
  [A, D],
  [A, B, D],
  [A, C, D],
  [A, C, B, D],
  [A, B, C, D, A],
  [A, B, A, B, C, D],
  [A, B, [700, 400], C, D],
  [A],
  [D, C, A],
])
  assert(!fitRoute(path), JSON.stringify(path));
for (const path of [
  lamps,
  lamps.slice().reverse(),
  [
    [1056, 160],
    [1002, 177],
    [926, 230],
    [975, 310],
    [817, 450],
  ],
])
  assert(fitRoute(path));
// Check two repeats at the center of every dot-length time slot.
const { seedCode, deskCode, morsePower, dotSeconds } = new Function(
  "const ease=n=>Math.min(1,Math.max(0,n));" +
    fs.readFileSync("../src/game/morse.js", "utf8") +
    "\nreturn {seedCode,deskCode,morsePower,dotSeconds}",
)();
for (const [code, str] of [
  [
    seedCode,
    "-..- .. -. --. / -.. . / -..- .. .- -. / ... .... . -. --. / -.-- ..- / --. ..- .- -. --.",
  ],
  [
    deskCode,
    "-.. . / -.-- .. / -..- ..- -. / -..- .. -. / . .-. / ... .... . -. --. , -..- .. .- -. --. / --. ..- .- -. --. / . .-. / --.. .... .- -. --.",
  ],
]) {
  const pattern =
    str
      .split(" , ")
      .map((clause) =>
        clause
          .split(" / ")
          .map((syllable) =>
            syllable
              .split(" ")
              .map((letter) =>
                [...letter].map((c) => (c === "." ? "1" : "111")).join("0"),
              )
              .join("000"),
          )
          .join("0".repeat(7)),
      )
      .join("0".repeat(11)) + "0".repeat(15);
  console.log("信号总拍数与循环秒数", code.period, code.period * dotSeconds);
  assert.equal(code.period, pattern.length);
  for (let i = 0; i < 2 * pattern.length; i++)
    assert.equal(
      morsePower(code, (i + 0.5) * dotSeconds),
      Number(pattern[i % pattern.length]),
    );
}
console.log("两条摩斯信号均通过点、划、字母间隔与重复间隔检查");
const errors = [];
async function open(browser, book = false, options = {}) {
  const p = await browser.newPage({
    viewport: { width: 1120, height: 700 },
    offline: true,
    ...options,
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.setDefaultTimeout(4000);
  await p.clock.install({ time: new Date(2026, 1, 1) });
  await p.clock.pauseAt(new Date(2026, 1, 1, 0, 1));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.goto(
    file(
      book === "player"
        ? "docs/index"
        : book
          ? "光合作用·关卡手册"
          : "dist/boundary",
    ),
  );
  return p;
}
async function step(p, ms, phase) {
  await p.clock.fastForward(ms);
  await p.clock.runFor(32);
  assert.equal(
    await p.getAttribute("#boundary", "data-phase"),
    phase,
    `${phase}, ${errors.join(",")}`,
  );
}
function roomFrame({ width, height }) {
  const s = Math.min(width / 1440, height / 900);
  return { s, x: (width - 1440 * s) / 2, y: (height - 900 * s) / 2 };
}
function project(p, [u, v]) {
  const { x, y, s } = roomFrame(p.viewportSize());
  return [x + u * s, y + v * s];
}
function projectedLamps(p, zoom = 1, [dx, dy] = [0, 0], pivot) {
  const { width, height } = p.viewportSize();
  const [cx, cy] = pivot ?? [width / 2, height / 2];
  return lamps.map((lamp) => {
    const [x, y] = project(p, lamp);
    return [cx + (x - cx) * zoom + dx, cy + (y - cy) * zoom + dy];
  });
}
function checkLamps(points, expected) {
  assert.equal(points.length, lamps.length, JSON.stringify(points));
  for (const [i, [x, y]] of points.entries()) {
    const [u, v] = expected[i];
    assert(
      Math.hypot(x - u, y - v) < 2,
      `灯 ${i + 1} 应在 (${u}, ${v})，实际在 (${x}, ${y})`,
    );
  }
}
async function readLamps(p, observe = true) {
  // Isolate pulsing white lights from the stationary grayscale room over one
  // cycle. Keep pixel buffers in the page, including on high-DPI touch screens.
  const sample = await p.locator("#boundaryView").evaluateHandle((c) => ({
    c,
    read: () => c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
  }));
  if (observe) {
    // One full pass of sunlight across all four facets (4.36 s).
    for (let i = 0; i < 15; i++) {
      await p.clock.fastForward(300);
      await sample.evaluate((s) => {
        const data = s.read();
        s.low ??= new Uint8Array(data.length / 4).fill(255);
        s.high ??= new Uint8Array(data.length / 4);
        for (let j = 0; j < s.low.length; j++) {
          const red = data[j * 4];
          s.low[j] = Math.min(s.low[j], red);
          s.high[j] = Math.max(s.high[j], red);
        }
      });
    }
  }
  const points = await sample.evaluate(({ c, read, low, high }) => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { width: w, height: h } = c,
      data = low ? null : read(),
      // On a narrow screen two adjacent lamps may be just 29 CSS pixels apart.
      scale = Math.min(w / 1440, h / 900),
      radius = Math.min(25, scale * 65),
      found = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const j = y * w + x,
          i = j * 4;
        // Normalize the pulse by available headroom to cancel background gradients.
        const lit = low
          ? still ? high[j]>135 : high[j] - low[j] > 0.65 * (255 - low[j])
          : data[i] > 85 && data[i] > data[i + 2] + 8;
        if (lit) {
          // The drifting seed also pulses during observation, below the glass.
          if (x > w / 2 + 300 * scale && y > h / 2 - 40 * scale) continue;
          let b = found.find(
            (q) => Math.hypot(q[0] / q[2] - x, q[1] / q[2] - y) < radius,
          );
          if (!b) {
            b = [0, 0, 0];
            found.push(b);
          }
          b[0] += x;
          b[1] += y;
          b[2]++;
        }
      }
    return found.map(([x, y, n]) => [
      ((x / n + 0.5) * c.clientWidth) / w,
      ((y / n + 0.5) * c.clientHeight) / h,
    ]);
  });
  await sample.dispose();
  assert.equal(points.length, lamps.length, JSON.stringify(points));
  await reachable(p, points);
  return points;
}
async function targets(p, expected = projectedLamps(p)) {
  const points = await readLamps(p, true);
  checkLamps(points, expected);
  return points;
}
async function wheel(p, deltaY, [clientX, clientY]) {
  // Dispatch synchronously so the paused clock never races the compositor.
  await p.dispatchEvent("#boundaryView", "wheel", { deltaY, clientX, clientY });
}
async function phaseIs(p, phase) {
  assert.equal(await p.getAttribute("#boundary", "data-phase"), phase);
}
async function pan(p, from, to) {
  await p.mouse.move(...from);
  await p.mouse.down({ button: "right" });
  await phaseIs(p, "observe");
  await p.mouse.move(...to, { steps: 4 });
  await phaseIs(p, "observe");
  await p.mouse.up({ button: "right" });
  await phaseIs(p, "observe");
}
async function draw(p, list, touch = false, wobble = 0, hold = false) {
  const pts = [list[0]];
  for (let i = 1; i < list.length; i++)
    for (let j = 1; j <= 16; j++)
      pts.push(
        list[i].map(
          (v, k) =>
            (v * j) / 16 +
            list[i - 1][k] * (1 - j / 16) +
            wobble * Math.sin(j * 0.64 + i * k),
        ),
      );
  if (touch) {
    const session = await p.context().newCDPSession(p);
    for (let i = 0; i < pts.length; i++)
      await session.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x: pts[i][0], y: pts[i][1] }],
      });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await session.detach();
    return;
  }
  await p.mouse.move(...pts[0]);
  await p.mouse.down();
  for (const pt of pts.slice(1)) await p.mouse.move(...pt);
  if (!hold) await p.mouse.up();
}
// Screen blending adds 0–6 levels to each RGB channel, leaving alpha unchanged.
const grainLimit = 6;
function sameRoom(actual, expected) {
  assert.equal(actual.length, expected.length);
  return actual.every((v, i) =>
    i % 4 === 3 ? v === expected[i] : Math.abs(v - expected[i]) <= grainLimit,
  );
}
async function center(p, r = 5) {
  return p.locator("#boundaryView").evaluate((c, r) => {
    const ctx = c.getContext("2d");
    return Array.from(
      ctx.getImageData(
        Math.floor(c.width / 2) - r,
        Math.floor(c.height * 0.466) - r,
        r * 2,
        r * 2,
      ).data,
    );
  }, r);
}
async function lightAt(p, x, y) {
  return p.locator("#boundaryView").evaluate(
    (c, [x, y]) => {
      const data = c
        .getContext("2d")
        .getImageData(Math.round(x) - 3, Math.round(y) - 3, 7, 7).data;
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += data[i];
      return sum / 49;
    },
    [x, y],
  );
}
async function reachable(p, pts) {
  assert(
    await p.evaluate(
      (points) =>
        points.every(
          ([x, y]) => document.elementFromPoint(x, y)?.id === "boundaryView",
        ),
      pts,
    ),
    JSON.stringify(pts),
  );
}
// Compare the same room pixels with the final edge image, away from the ink
// and glints. The stroke direction determines which end clears first.
async function ripple(p, path, snap = async () => {}) {
  const sample = await p.locator("#boundaryView").evaluateHandle((c, path) => {
    const ctx = c.getContext("2d");
    // Sample just beyond each endpoint, on the side facing away from the line.
    const ends = [path[0], path.at(-1)];
    return () => ends.map(([x, y], k) => {
      const side = Math.sign(x - ends[1 - k][0]);
      const data = ctx.getImageData(Math.round(x + side * 39) - 12, Math.round(y) - 20, 24, 40).data;
      return Array.from(data.filter((_, i) => i % 4 === 1));
    });
  }, path);
  const read = () => sample.evaluate((get) => get());
  const soft = await read();
  await step(p, 90, "reveal");
  const early = [];
  for (const ms of [218, 318, 318]) {
    await step(p, ms, "reveal");
    early.push(await read());
    if (early.length === 2) await snap("12   收笔处泛起涟漪");
  }
  await step(p, 1132, "reveal");
  const later = await read();
  await snap("13   涟漪向外扩散 · 轮廓逐渐清晰");
  await step(p, 1400, "reveal");
  const restored = await read();
  await step(p, 1000, "edges");
  const full = await read();
  await sample.dispose();
  const error = (frame) => full.map((end, k) =>
    end.reduce((sum, v, i) => sum + Math.abs(v - frame[k][i]), 0) / end.length,
  );
  const base = error(soft);
  assert(base.every((v) => v > 2), "两端的柔焦背景应与边缘图有明显差别");
  const progress = early.map(error);
  assert(
    progress.some(([start, last]) => start > base[0] * 0.6 && last < base[1] * 0.4),
    `收笔处应先变清晰 ${JSON.stringify({ base, progress })}`,
  );
  assert(error(later).every((v, k) => v < base[k] * 0.4), "涟漪应扩散到起笔处");
  assert(error(restored).every((v, k) => v < base[k] * 0.2), "恢复常速时应保持清晰");
}
async function finish(p, elapsed = 0, path) {
  await step(p, 1400 - elapsed - 32, "snap");
  if (path) await ripple(p, path);
  else {
    await step(p, 90, "reveal");
    await step(p, 4350, "reveal");
    await step(p, 150, "edges");
  }
  // Count only the room. Letterboxing must not dilute the edge density.
  const edges = await p.locator("#boundaryView").evaluate((c, { x, y, s }) => {
    const dpr = c.width / c.clientWidth;
    const d = c
      .getContext("2d")
      .getImageData(
        Math.ceil(x * dpr),
        Math.ceil(y * dpr),
        Math.floor(1440 * s * dpr),
        Math.floor(900 * s * dpr),
      ).data;
    let white = 0,
      dark = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 125) white++;
      if (d[i] < 25) dark++;
    }
    return [(white * 4) / d.length, (dark * 4) / d.length];
  }, roomFrame(p.viewportSize()));
  assert(edges[0] > 0.005 && edges[1] > 0.38, JSON.stringify(edges));
  console.log("边缘图亮线与暗部比例", edges);
}
const letterText = fs
  .readFileSync("../src/game/letter.txt", "utf8")
  .trim()
  .replaceAll("\r\n", "\n");
async function desktop(b) {
  const p = await open(b),
    shots = [];
  async function snap(label) {
    shots.push([
      label,
      (await p.screenshot({ type: "png" })).toString("base64"),
    ]);
  }
  await step(p, 350, "observe");
  const initial = await center(p, 17);
  await snap("01   原来的视角");
  assert.equal(
    await p.locator("#boundary .roomTools, #retryBoundary, #backBoundary, #blink").count(),
    0,
  );
  const points = projectedLamps(p);
  await step(p, 1200, "observe");
  assert(sameRoom(await center(p, 17), initial), "等待时镜头发生变化");
  await snap("02   日光掠过玻璃 · 镜头静止");
  await step(p, 720, "observe");
  await snap("03   一颗种子从画外飘来");
  await step(p, 2240, "observe");
  await snap("04   种子停稳 · 微光闪烁");
  const high = await lightAt(p, 1120 * 0.81, 700 * 0.73);
  await step(p, 700, "observe");
  const low = await lightAt(p, 1120 * 0.81, 700 * 0.73);
  assert(high > low + 35, `种子明暗 ${high} / ${low}`);
  await p.mouse.move(...project(p, [454, 540]));
  await p.mouse.down();
  await phaseIs(p, "draw");
  await p.mouse.move(...project(p, [510, 555]), { steps: 6 });
  await step(p, 180, "draw");
  await snap("05   左键落笔 · 绒毛化成流光");
  await step(p, 260, "draw");
  await snap("06   日光放慢 · 余光散开");
  const soft = await center(p, 17);
  assert(sameRoom(soft, initial), "绘制时应保留原来的柔焦房间");
  assert(soft.some((v, i) => i % 4 === 0 && v > grainLimit), "绘制背景为黑色");
  await step(p, 840, "draw");
  checkLamps(await readLamps(p, false), points);
  await snap("07   金色光点留在原位");
  await p.mouse.up();
  await phaseIs(p, "observe");
  await p.mouse.click(...points[1]);
  await phaseIs(p, "observe");
  console.log("绘制时视角锁定，种子信号亮暗", high, low);
  await draw(p, [points[0], points[3]], false, 0, true);
  await step(p, 200, "draw");
  await snap("08   直线跳过两处转角");
  await p.mouse.up();
  await phaseIs(p, "observe");
  await draw(p, points.concat([points[0]]));
  await phaseIs(p, "observe");
  await step(p, 1400, "observe");
  await snap("09   松手后继续观察");
  const reverse = points.slice().reverse();
  await draw(p, reverse, false, 10, true);
  await step(p, 16, "draw");
  await snap("10   从末端反向绘制");
  await p.mouse.up();
  await step(p, 775, "snap");
  await snap("11   吸附完成 · 保留柔焦背景");
  await step(p, 561, "snap");
  await ripple(p, reverse, snap);
  assert(!sameRoom(await center(p, 17), initial), "边缘图应与柔焦背景不同");
  await step(p, 1350, "edges");
  await snap("14   同一位置 · 恢复边缘感知");
  // Chapter 1 no longer carries a Morse lamp or letter on the workbench.
  const desk = project(p, [454, 540]);
  await p.mouse.move(...desk);
  await p.mouse.down();
  await step(p, 1400, "edges");
  await p.mouse.up();
  assert(await p.isHidden("#lightLetter"), "第一章不再提供读信入口");
  assert.equal(await p.getAttribute("#boundary", "data-phase"), "edges");
  await p.keyboard.press("Escape");
  await step(p, 500, "observe");
  await p.mouse.move(...points[0]);
  await p.mouse.down();
  await step(p, 800, "draw");
  await p.keyboard.press("Escape");
  await p.mouse.up();
  await step(p, 400, "observe");
  const png = await p.evaluate(async (shots) => {
    const c = document.createElement("canvas");
    c.width = 1120;
    c.height = Math.ceil(shots.length / 2) * 390;
    const g = c.getContext("2d");
    g.fillStyle = "#081315";
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = "high";
    for (let i = 0; i < shots.length; i++) {
      const [label, png] = shots[i];
      const image = new Image();
      image.src = "data:image/png;base64," + png;
      await image.decode();
      const x = (i % 2) * 560,
        y = Math.floor(i / 2) * 390;
      g.drawImage(image, x, y, 560, 350);
      g.fillStyle = "#e2d8c2";
      g.font = "16px Microsoft YaHei";
      g.fillText(label, x + 18, y + 376);
    }
    return c.toDataURL().split(",")[1];
  }, shots);
  fs.writeFileSync("边界·关键帧.png", Buffer.from(png, "base64"));
  await p.close();
}
async function player(b) {
  const source = fs.readFileSync("../docs/index.html", "utf8");
  assert(source.startsWith("<!doctype html>"));
  assert(
    source
      .slice(0, 1024)
      .includes("<!-- 幸得先生予光，得以循心而生，向光而长。 -->"),
  );
  assert(source.slice(0, 1024).includes(letterText));
  assert.equal(source.split("幸得先生").length, 2);
  assert(
    !/THANKS|XYJ/.test(
      source.replace(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g, "")
        .replace(/<script id="naiwa" type="application\/octet-stream">[A-Za-z0-9+/=]+<\/script>/g, ""),
    ),
  );
  assert(!/回到手册|草案|批注|<!--LETTER|localhost|node_modules/.test(source));
  const p = await open(b, "player");
  assert.deepEqual(
    await p.locator("dialog[open]").evaluateAll((a) => a.map((x) => x.id)),
    ["awakening"],
  );
  await draw(
    p,
    Array.from({ length: 9 }, (_, i) => [
      560 + 187 * Math.cos((Math.PI * i) / 4),
      326 + 187 * Math.sin((Math.PI * i) / 4),
    ]),
  );
  await p.clock.fastForward(8050);
  await p.clock.runFor(48);
  await step(p, 0, "observe");
  assert(await p.isHidden("#awakening"));
  const pts = projectedLamps(p);
  // Subtract the soft room in a region clear of ink, lamps and controls.
  const seedRegion = await p.locator("#boundaryView").evaluateHandle((c) => {
    const read = () => c.getContext("2d").getImageData(700, 370, 420, 230).data;
    return { read, base: read() };
  });
  const seedPixels = () =>
    seedRegion.evaluate(({ read, base }, limit) => {
      const d = read();
      let x = 0,
        n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (d[i + 2] > base[i + 2] + limit) {
          x += 700 + ((i / 4) % 420);
          n++;
        }
      return { x: n ? x / n : 0, n };
    }, grainLimit);
  await step(p, 1400, "observe");
  assert.equal((await seedPixels()).n, 0);
  await p.mouse.move(...pts[0]);
  await p.mouse.down();
  await p.mouse.move(...pts[1], { steps: 10 });
  await step(p, 280, "draw");
  assert.equal((await seedPixels()).n, 0);
  await step(p, 5100, "draw");
  assert.equal((await seedPixels()).n, 0);
  await p.mouse.up();
  await phaseIs(p, "observe");
  await step(p, 1580, "observe");
  assert.equal((await seedPixels()).n, 0);
  await step(p, 708, "observe");
  const entry = await seedPixels();
  await step(p, 480, "observe");
  const mid = await seedPixels();
  assert(
    entry.x > 1030 && mid.x < entry.x - 20 && mid.x > 930,
    JSON.stringify({ entry, mid }),
  );
  await p.mouse.move(...pts[0]);
  await p.mouse.down();
  await p.mouse.move(...pts[1], { steps: 10 });
  await step(p, 144, "draw");
  const scatter = await seedPixels();
  assert(
    scatter.n > mid.n && Math.abs(scatter.x - mid.x) < 45,
    JSON.stringify({ mid, scatter }),
  );
  await step(p, 1000, "draw");
  assert.equal((await seedPixels()).n, 0);
  await p.mouse.up();
  await step(p, 4600, "observe");
  const settled = await seedPixels();
  assert(settled.x > 895 && settled.x < 935);
  await pan(p, pts[0], pts[1]);
  await step(p, 1200, "observe");
  assert(Math.abs((await seedPixels()).x - settled.x) < 25, "右键不应吹散种子");
  await draw(p, pts);
  await step(p, 260, "snap");
  assert((await seedPixels()).n > 0);
  await step(p, 860, "snap");
  assert.equal((await seedPixels()).n, 0);
  await seedRegion.dispose();
  await finish(p, 260 + 860 + 2 * 32, pts);
  await p.mouse.click(...project(p, [454, 540]));
  assert(await p.isHidden("#lightLetter"));
  // Keep the pointer still on the dark left wall through the first drop and handoff.
  const cursor = [56, 192];
  const blueAtCursor = (selector) => p.locator(selector).evaluate((c, [x, y]) => {
    const data = c.getContext("2d").getImageData(x - 2, y - 2, 5, 5).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i + 2] - data[i];
    return sum / 25;
  }, cursor);
  const background = await blueAtCursor("#boundaryView");
  await p.mouse.move(...cursor);
  await step(p, 2500, "edges");
  assert(
    (await blueAtCursor("#boundaryView")) > background + 20,
    "叶尖滴水时小蓝点应保持可见",
  );
  for (let i = 0; i < 60 && !(await p.isHidden("#boundary")); i++) {
    await p.clock.fastForward(300);
    await p.clock.runFor(32);
  }
  assert(await p.isHidden("#boundary"));
  assert.equal(await p.getAttribute("#journey", "data-stage"), "2");
  assert.equal(await p.getAttribute("#journey", "data-phase"), "observe");
  assert(
    (await blueAtCursor("#field")) > background + 20,
    "第二章开场时小蓝点应留在原位",
  );
  console.log("发布版离线通关、第一章无彩蛋入口、自动衔接第二章通过。种子像素测量", {
    entry,
    mid,
    scatter,
    settled,
  });
  await p.close();
}
async function manual(b) {
  const p = await open(b, true);
  await p.click("#playEye");
  await draw(
    p,
    Array.from({ length: 9 }, (_, i) => [
      560 + 187 * Math.cos((Math.PI * i) / 4),
      326 + 187 * Math.sin((Math.PI * i) / 4),
    ]),
  );
  await p.clock.fastForward(8050);
  await p.keyboard.press("Escape");
  await p.click('#tabs [data-i="1"]');
  await p.click("#playBoundary");
  await step(p, 800, "observe");
  await p.keyboard.press("ArrowRight");
  await step(p, 750, "observe");
  assert.equal(await p.textContent("#name"), "边界");
  await targets(p);
  await p.setViewportSize({ width: 1536, height: 480 });
  await p.clock.runFor(96);
  const wide = await targets(p);
  await draw(p, wide);
  await finish(p);
  await p.close();
  console.log("手册切章和超宽屏正向绘制通过");
}
async function mobile(b) {
  const p = await open(b, "player", {
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
    deviceScaleFactor: 2,
  });
  await draw(
    p,
    Array.from({ length: 9 }, (_, i) => [
      187.5 + 84 * Math.cos((Math.PI * i) / 4),
      398 + 84 * Math.sin((Math.PI * i) / 4),
    ]),
    true,
  );
  await p.clock.fastForward(8050);
  await p.clock.runFor(48);
  await step(p, 510, "observe");
  const pinch = await p.context().newCDPSession(p);
  const touch = (type, points) => pinch.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map(([x, y], id) => ({ id, x, y })),
  });
  await touch("touchStart", [[138, 406]]);
  await phaseIs(p, "draw");
  await touch("touchStart", [[138, 406], [238, 406]]);
  await phaseIs(p, "observe");
  await touch("touchMove", [[128, 406], [248, 406]]);
  await touch("touchMove", [[146, 415], [266, 415]]);
  await touch("touchEnd", []);
  await pinch.detach();
  await step(p, 60, "observe");
  const zoomed = projectedLamps(p, 1.2, [18, 9], [188, 406]);
  await targets(p, zoomed);
  // A new one-finger stroke must leave the translated view in place.
  await draw(
    p,
    [
      [180, 405],
      [198, 414],
    ],
    true,
  );
  await step(p, 60, "observe");
  await p.touchscreen.tap(...zoomed[3]);
  await phaseIs(p, "observe");
  // Let the tap and missed-stroke hints fade before sampling static glints.
  await step(p, 5600, "observe");
  const pts = await targets(p, zoomed);
  await draw(p, pts, true, 5);
  await finish(p);
  await step(p, 2700, "edges");
  const [x, y] = project(p, [454, 540]);
  await p.touchscreen.tap(x, y);
  assert(await p.isHidden("#lightLetter"));
  await step(p, 1200, "edges");
  await p.close();
  console.log("竖屏触摸、减少动效和自动续章通过");
}
async function checkRoomBounds(p) {
  // In observe mode only the padding is black. Measure both centerlines in CSS pixels.
  const bounds = await p.locator("#boundaryView").evaluate((c) => {
    const ctx = c.getContext("2d");
    function span({ data }, size) {
      const lit = (v, i) => i % 4 === 0 && v > 0;
      const scale = (4 * size) / data.length;
      return [
        (data.findIndex(lit) / 4) * scale,
        (data.findLastIndex(lit) / 4 + 1) * scale,
      ];
    }
    return [
      ...span(ctx.getImageData(0, c.height / 2, c.width, 1), c.clientWidth),
      ...span(ctx.getImageData(c.width / 2, 0, 1, c.height), c.clientHeight),
    ];
  });
  const size = p.viewportSize();
  const { x, y } = roomFrame(size);
  const expected = [x, size.width - x, y, size.height - y];
  assert(
    bounds.every((v, i) => Math.abs(v - expected[i]) < 2),
    `房间边界应为 ${expected}，实际为 ${bounds}`,
  );
}
async function explore(b) {
  const p = await open(b);
  await step(p, 350, "observe");
  const full = projectedLamps(p);
  await pan(p, [550, 350], [500, 300]);
  await step(p, 80, "observe");
  await targets(p, full);
  const pivot = [360, 250];
  await wheel(p, -100, pivot);
  await step(p, 60, "observe");
  const zoomed = projectedLamps(p, 1.2, [0, 0], pivot);
  await targets(p, zoomed);
  await draw(p, [[640, 390], [550, 355]], false, 0, true);
  await phaseIs(p, "draw");
  await p.mouse.up();
  await phaseIs(p, "observe");
  await step(p, 5600, "observe");
  await targets(p, zoomed);
  await pan(p, [640, 390], [550, 355]);
  await step(p, 60, "observe");
  const expected = projectedLamps(p, 1.2, [-90, -35], pivot);
  const observed = await targets(p, expected);
  // Draw one continuous stroke through the measured points, even if the
  // player tries to zoom or reset the view while holding the left button.
  await p.mouse.move(...observed[0]);
  await p.mouse.down();
  await phaseIs(p, "draw");
  await wheel(p, -100, pivot);
  await step(p, 60, "draw");
  await p.keyboard.press("0");
  await step(p, 60, "draw");
  for (const point of observed.slice(1)) await p.mouse.move(...point, { steps: 16 });
  await p.mouse.up();
  await step(p, 240, "snap");
  await finish(p, 240 + 32);
  // The glints are narrow slivers on the crack, no longer solid bulbs.
  for (const [x,y] of observed) {
    const peak = await p.locator('#boundaryView').evaluate((c,[x,y])=>{
      const rgb=c.getContext('2d').getImageData(Math.round(x)-3,Math.round(y)-3,7,7).data;
      return Math.max(...rgb.filter((_,i)=>i%4===0));
    },[x,y]);
    assert(peak>125,`裂纹应经过 (${x}, ${y})`);
  }
  await p.close();
  console.log("指针缩放、放大后平移、绘制时视角锁定及按观测灯位通关通过");
}
async function limits(b) {
  const p = await open(b);
  for (const [width, height] of [
    [375, 812],
    [844, 390],
    [1536, 480],
    [1366, 768],
  ]) {
    await p.setViewportSize({ width, height });
    await step(p, 100, "observe");
    for (const [sx, sy] of [
      [0, 0],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]) {
      // A half step keeps all four lights visible even at the extreme corners.
      const zoom = sx ? Math.sqrt(1.2) : 1;
      const { s } = roomFrame(p.viewportSize());
      const expected = projectedLamps(p, zoom, [
        sx * 720 * s * (zoom - 1),
        sy * 450 * s * (zoom - 1),
      ]);
      if (sx) {
        await wheel(p, -50, [width / 2, height / 2]);
        await pan(p, [width / 2, height / 2], [
          width * (0.5 + sx * 1.15),
          height * (0.5 + sy * 1.15),
        ]);
        await step(p, 50, "observe");
      }
      await checkRoomBounds(p);
      await targets(p, expected);
      await p.keyboard.press("0");
      await step(p, 60, "observe");
      await checkRoomBounds(p);
    }
    console.log("全景拖动不缩放；放大后四向平移止于边界并可回到全景", width, height);
  }
  await p.close();
}
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  try {
    await desktop(b);
    if (handbookMode) await manual(b);
    await mobile(b);
    await explore(b);
    await limits(b);
    await player(b);
    assert.deepEqual(errors, []);
    console.log("第一章离线试演通过");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e, errors);
  process.exitCode = 1;
});
