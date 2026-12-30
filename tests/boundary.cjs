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
    [342, 179],
    [470, 218],
    [541, 289],
    [511, 380],
    [616, 460],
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
async function targets(p) {
  // Locate the four afterimages from actual canvas pixels, independently of the camera math.
  return p.locator("#boundaryView").evaluate((c) => {
    const { width: w, height: h } = c,
      data = c.getContext("2d").getImageData(0, 0, w, h).data,
      found = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i] > 85 && data[i] > data[i + 2] + 8) {
          let b = found.find(
            (q) => Math.hypot(q[0] / q[2] - x, q[1] / q[2] - y) < 25,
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
  assert.equal(pts.length, 4);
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
async function finish(p) {
  await step(p, 1350, "reveal");
  await step(p, 1400, "edges");
  const edges = await p.locator("#boundaryView").evaluate((c) => {
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let white = 0,
      dark = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 125) white++;
      if (d[i] < 25) dark++;
    }
    return [(white * 4) / d.length, (dark * 4) / d.length];
  });
  assert(edges[0] > 0.005 && edges[1] > 0.38, JSON.stringify(edges));
  console.log("边缘图亮线与暗部比例", edges);
}
const letterText = fs
  .readFileSync("../src/game/letter.txt", "utf8")
  .trim()
  .replaceAll("\r\n", "\n");
async function verifyLetter(p) {
  const dialog = p.locator("#lightLetter");
  assert(await dialog.isVisible());
  await dialog.evaluate(async (d) => {
    await Promise.all(d.getAnimations().map((a) => a.finished));
  });
  assert.equal(
    await dialog
      .locator("p")
      .evaluateAll((lines) => lines.map((l) => l.textContent).join("\n\n")),
    letterText,
  );
  assert.doesNotMatch(
    await dialog.innerText(),
    /幸得先生|向光而长|THANKS|XYJ|[−·]/,
  );
  assert(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth));
}
async function verifyLightOnly(p) {
  assert(await p.isHidden("#lightLetter"));
  assert.equal(await p.locator("#lightLetter .radio").count(), 0);
  assert.deepEqual(
    await p.locator("dialog[open]").evaluateAll((a) => a.map((x) => x.id)),
    ["boundary"],
  );
  assert(
    !/幸得先生|向光而长|THANKS|XYJ|我画下一个圆/.test(
      await p.locator("body").innerText(),
    ),
  );
}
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
  await step(p, 4250, "observe");
  assert.deepEqual(await center(p, 17), initial, "等待时镜头发生变化");
  await snap("02   四灯轮亮 · 镜头静止");
  await p.keyboard.press("Space");
  await step(p, 320, "closing");
  await snap("03   残影留在原位");
  await step(p, 360, "draw");
  await step(p, 360, "draw");
  await snap("04   闭眼 · 纯黑底色");
  const before = await targets(p);
  await reachable(p, before);
  const untouched = await p.locator("#boundaryView").evaluate((c) => {
    const ctx = c.getContext("2d"),
      d = ctx.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4)
      if (!d[i] && !d[i + 1] && !d[i + 2]) n++;
    return (n * 4) / d.length;
  });
  assert(untouched > 0.975, `黑底占比 ${untouched}`);
  await step(p, 1920, "draw");
  await snap("05   一颗种子从画外飘来");
  await step(p, 2208, "draw");
  await snap("06   种子停稳 · 微光闪烁");
  const high = await lightAt(p, 1120 * 0.81, 700 * 0.73);
  await step(p, 700, "draw");
  const low = await lightAt(p, 1120 * 0.81, 700 * 0.73);
  assert(high > low + 35, `种子明暗 ${high} / ${low}`);
  await p.mouse.move(...before[0]);
  await p.mouse.down();
  await step(p, 180, "draw");
  await snap("07   落笔 · 绒毛化成流光");
  await p.mouse.up();
  await step(p, 260, "draw");
  await snap("08   余光随风散开");
  await step(p, 840, "draw");
  await p.click("#blink");
  await step(p, 500, "observe");
  assert.deepEqual(await center(p, 17), initial, "主动重看时视角改变");
  await draw(p, [
    [300, 300],
    [255, 280],
  ]);
  await step(p, 100, "observe");
  const dragged = await center(p, 17);
  assert.notDeepEqual(dragged, initial);
  await step(p, 3650, "observe");
  assert.deepEqual(await center(p, 17), dragged, "松手后自动回正");
  await p.click("#blink");
  await step(p, 730, "draw");
  const points = await targets(p);
  await reachable(p, points);
  console.log({ before, points });
  for (let i = 0; i < 4; i++) {
    assert(Math.abs(points[i][0] - before[i][0] + 45) < 2);
    assert(Math.abs(points[i][1] - before[i][1] + 20) < 2);
  }
  console.log(
    "闭眼黑底占比",
    untouched,
    "拖动后四灯保持位置，种子信号亮暗",
    high,
    low,
  );
  await draw(p, [points[0], points[3]]);
  await step(p, 200, "draw");
  await draw(p, points.concat([points[0]]));
  await step(p, 1400, "draw");
  await snap("09   重试 · 转角微光");
  await draw(p, points.slice().reverse(), false, 10, true);
  await step(p, 16, "draw");
  await snap("10   从末端反向绘制");
  await p.mouse.up();
  await step(p, 775, "snap");
  await snap("11   吸附 · 闭眼完成修复");
  await step(p, 520, "reveal");
  await step(p, 80, "reveal");
  const first = await center(p, 6);
  await snap("12   睁眼 · 第一缕光");
  await step(p, 352, "reveal");
  const partial = await center(p, 90);
  await snap("13   叶片后已经是黑白线条");
  await step(p, 750, "edges");
  assert.deepEqual(await center(p, 6), first, "第一次透光看到了旧灰度图");
  const full = await center(p, 90);
  const maxDelta = full.reduce(
    (max, v, i) => Math.max(max, Math.abs(v - partial[i])),
    0,
  );
  console.log("半开与全开时 180 × 180 区域的最大通道误差", maxDelta);
  assert(maxDelta <= 1, "裁剪内图像与全开图像差异超过 1 级");
  assert.notDeepEqual(initial, await center(p, 17));
  await step(p, 1350, "edges");
  await snap("14   同一位置 · 恢复边缘感知");
  const deskX = points[0][0] + 104 * 0.84,
    deskY = points[0][1] + 376 * 0.84;
  const dim = await lightAt(p, deskX, deskY);
  await step(p, 1170, "edges");
  const lit = await lightAt(p, deskX, deskY);
  assert(lit > dim + 20, `工作台信号亮暗 ${lit} / ${dim}`);
  await snap("15   工作台的回音");
  console.log("开眼时已是边缘图，工作台信号亮暗", lit, dim);
  const desk = [deskX, deskY];
  await draw(p, [desk, [deskX - 40, deskY], desk]);
  await p.mouse.click(...desk);
  await p.keyboard.press("Enter");
  await step(p, 70, "edges");
  await verifyLightOnly(p);
  assert.deepEqual(await center(p, 90), full);
  await p.mouse.down();
  await p.mouse.move(deskX - 30, deskY);
  await p.mouse.move(...desk);
  await step(p, 1300, "edges");
  await p.mouse.up();
  await verifyLightOnly(p);
  await p.mouse.down();
  await step(p, 1050, "edges");
  await verifyLightOnly(p);
  await step(p, 180, "edges");
  await p.mouse.up();
  await verifyLetter(p);
  await p.screenshot({ path: "letter.png" });
  await snap("16   长按工作台灯 · 读信");
  await p.keyboard.press("Escape");
  await step(p, 100, "edges");
  await verifyLightOnly(p);
  assert.deepEqual(await center(p, 90), full);
  await p.click("#retryBoundary");
  await step(p, 500, "observe");
  await p.keyboard.press("Space");
  await step(p, 800, "draw");
  await p.mouse.move(...points[0]);
  await p.mouse.down();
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
      source.replace(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g, ""),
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
  await p.click("#toBoundary");
  await step(p, 100, "observe");
  assert(await p.isHidden("#awakening"));
  await p.keyboard.press("Space");
  await step(p, 750, "draw");
  const pts = await targets(p);
  // Inspect a region clear of the stroke, lamps, brush and controls.
  const seedPixels = () =>
    p.locator("#boundaryView").evaluate((c) => {
      const d = c.getContext("2d").getImageData(700, 280, 420, 320).data;
      let x = 0,
        n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (d[i + 2] > 5) {
          x += 700 + ((i / 4) % 420);
          n++;
        }
      return { x: n ? x / n : 0, n };
    });
  await step(p, 1660, "draw");
  assert.equal((await seedPixels()).n, 0);
  await p.mouse.move(...pts[0]);
  await p.mouse.down();
  await step(p, 280, "draw");
  assert.equal((await seedPixels()).n, 0);
  await step(p, 5100, "draw");
  assert.equal((await seedPixels()).n, 0);
  await p.mouse.up();
  await step(p, 2320, "draw");
  const entry = await seedPixels();
  await step(p, 480, "draw");
  const mid = await seedPixels();
  assert(
    entry.x > 1030 && mid.x < entry.x - 20 && mid.x > 930,
    JSON.stringify({ entry, mid }),
  );
  await p.mouse.click(...pts[0]);
  await step(p, 144, "draw");
  const scatter = await seedPixels();
  assert(
    scatter.n > mid.n && Math.abs(scatter.x - mid.x) < 45,
    JSON.stringify({ mid, scatter }),
  );
  await step(p, 1000, "draw");
  assert.equal((await seedPixels()).n, 0);
  await step(p, 3600, "draw");
  const settled = await seedPixels();
  assert(settled.x > 895 && settled.x < 935);
  await draw(p, pts);
  await step(p, 260, "snap");
  assert((await seedPixels()).n > 0);
  await step(p, 860, "snap");
  assert.equal((await seedPixels()).n, 0);
  await finish(p);
  await p.mouse.click(380, 432);
  await verifyLightOnly(p);
  await step(p, 2700, "edges");
  await p.mouse.click(380, 432);
  await verifyLightOnly(p);
  await p.keyboard.down("Enter");
  await step(p, 1250, "edges");
  await p.keyboard.up("Enter");
  await verifyLetter(p);
  await p.click("#foldLetter");
  await p.click("#backBoundary");
  assert(await p.isHidden("#boundary"));
  assert.equal(await p.getAttribute("#awakening", "data-phase"), "find");
  console.log("发布版离线通关、纯闪光、返回序章通过。种子像素测量", {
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
  await p.click("#toBoundary");
  await step(p, 800, "observe");
  assert.equal(await p.textContent("#name"), "边界");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("Escape");
  assert(await p.isHidden("#boundary"));
  assert.equal(await p.textContent("#name"), "边界");
  await p.click("#playBoundary");
  await p.click("#blink");
  await step(p, 750, "draw");
  const pts = await targets(p);
  assert.equal(pts.length, 4);
  await p.setViewportSize({ width: 1536, height: 480 });
  await p.clock.runFor(96);
  const wide = await targets(p);
  await reachable(p, wide);
  await draw(p, wide);
  await finish(p);
  await p.click("#backBoundary");
  assert(await p.isHidden("#boundary"));
  await p.click('#tabs [data-i="2"]');
  assert(await p.isHidden("#playBox"));
  await p.close();
  console.log("序章衔接、切章、重开、超宽屏正向绘制通过");
}
async function mobile(b) {
  const p = await open(b, handbookMode || "player", {
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
    deviceScaleFactor: 2,
  });
  if (handbookMode) await p.tap("#playEye");
  await draw(
    p,
    Array.from({ length: 9 }, (_, i) => [
      187.5 + 118 * Math.cos((Math.PI * i) / 4),
      378 + 118 * Math.sin((Math.PI * i) / 4),
    ]),
    true,
  );
  await p.clock.fastForward(8050);
  await p.tap("#toBoundary");
  await step(p, 510, "observe");
  await p.tap("#blink");
  await step(p, 230, "draw");
  const pts = await targets(p);
  assert.equal(pts.length, 4, JSON.stringify(pts));
  await step(p, 5000, "draw");
  await draw(p, pts, true, 5);
  await finish(p);
  await step(p, 2700, "edges");
  const scale = (812 / 900) * 1.08;
  await p.touchscreen.tap(pts[0][0] + 104 * scale, pts[0][1] + 376 * scale);
  await verifyLightOnly(p);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: pts[0][0] + 104 * scale, y: pts[0][1] + 376 * scale }],
  });
  await step(p, 1230, "edges");
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
  await verifyLetter(p);
  await p.screenshot({ path: "letter-mobile.png", scale: "css" });
  await p.tap("#foldLetter");
  await verifyLightOnly(p);
  await step(p, 60, "edges");
  await p.tap("#backBoundary");
  assert(await p.isHidden("#boundary"));
  await p.close();
  console.log("竖屏触摸、减少动效和返回通过");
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
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]) {
      await p.mouse.move(width / 2, height / 2);
      await p.mouse.down();
      await p.mouse.move(width * (0.5 + sx * 1.15), height * (0.5 + sy * 1.15));
      await p.mouse.up();
      await p.keyboard.press("Space");
      await step(p, 750, "draw");
      const corners = await targets(p);
      await reachable(p, corners);
      await p.keyboard.press("Space");
      await step(p, 550, "observe");
    }
    console.log("四角拖动后四个落笔点均可操作", width, height);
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
