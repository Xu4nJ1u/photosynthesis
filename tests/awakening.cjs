const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");

const file = (name) => pathToFileURL(resolve(__dirname, "..", name)).href;
const errors = [];
const handbookMode = process.argv.includes("--handbook");

async function newPage(browser, options = {}) {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1024, height: 700 },
    ...options,
  });
  page.on("pageerror", (error) =>
    errors.push(`${page.url()} ${error.message}`),
  );
  page.setDefaultTimeout(5000);
  // 在加载页面前暂停时钟，手势期间不会因机器快慢跨过动画阶段。
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  return page;
}

async function expectPhase(page, phase, label) {
  // 快进只触发一次到期回调，再跑两帧，让下一帧才刷新的内容也进入断言。
  await page.clock.runFor(32);
  assert(await page.isVisible("#iris"), `${label}，画布不可见`);
  assert.equal(
    await page.getAttribute("#awakening", "data-phase"),
    phase,
    label,
  );
  if (!handbookMode)
    assert.equal(await page.locator("#eyeEnd, .roomTools").count(), 0);
}

async function expectWordless(page, label, phase = "find") {
  await expectPhase(page, phase, label);
  const visible = await page.locator("#awakening").evaluate((dialog) => {
    // 忽略读屏专用的裁剪或屏外说明，以及手册的退出图标。
    function shown(el) {
      if (el.closest("#exitEye, canvas, script, style")) return false;
      if (
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        return false;
      const box = el.getBoundingClientRect();
      if (
        box.right <= 0 ||
        box.bottom <= 0 ||
        box.left >= innerWidth ||
        box.top >= innerHeight
      )
        return false;
      for (let node = el; node !== dialog; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (
          style.clipPath === "inset(50%)" ||
          /^rect\(0px, 0px, 0px, 0px\)$/.test(style.clip)
        )
          return false;
        if (
          style.overflow === "hidden" &&
          node.offsetWidth <= 1 &&
          node.offsetHeight <= 1
        )
          return false;
      }
      return true;
    }
    const items = [];
    const text = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT);
    while (text.nextNode()) {
      const node = text.currentNode;
      if (node.data.trim() && shown(node.parentElement))
        items.push(node.data.trim());
    }
    for (const button of dialog.querySelectorAll(
      'button, [role="button"], input[type="button"]',
    )) {
      if (shown(button)) items.push(`#${button.id || button.tagName}`);
    }
    return items;
  });
  assert.deepEqual(visible, [], `${label}，出现文字或辅助按钮`);
}

async function draw(page, turns, scale = 1, touch = false) {
  const {
    x,
    y,
    width: w,
    height: h,
  } = await page.locator("#iris").boundingBox();
  const roomHeight = Math.min(h, w * 0.625);
  const radius = Math.min(0.36 * roomHeight, 0.267 * h) * scale;
  const points = Array.from({ length: 49 }, (_, i) => {
    const angle = (turns * 2 * Math.PI * i) / 48;
    return {
      x: x + w / 2 + radius * Math.cos(angle),
      y: y + h / 2 - roomHeight * 0.034 + radius * 0.94 * Math.sin(angle),
    };
  });
  if (touch) {
    // 浏览器派发实际的触摸序列，覆盖指针捕获和页面滚动对绘制的影响。
    const session = await page.context().newCDPSession(page);
    const dispatch = (type, touchPoints) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints });
    try {
      await dispatch("touchStart", [points[0]]);
      for (const point of points.slice(1)) await dispatch("touchMove", [point]);
      await dispatch("touchEnd", []);
    } finally {
      await session.detach();
    }
    return;
  }
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(point.x, point.y);
  await page.mouse.up();
}

// Sample actual canvas pixels after a good stroke, before the controls appear.
async function checkOpening(page, reduced = false) {
  const samples = [];
  // In reduced motion the aperture can pass the entire portrait room by 3.45s.
  const stages = reduced ? [2450, 2800, 3200] : [3450, 3750, 4100];
  let elapsed = 0;
  for (const ms of [1500, 1900, 2120, ...stages, 4960, 7600]) {
    await page.clock.fastForward(ms - elapsed);
    elapsed = ms;
    samples.push(
      await page.locator("#iris").evaluate((canvas) => {
        const { width: w, height: h } = canvas;
        const data = canvas.getContext("2d").getImageData(0, 0, w, h).data;
        let visible = 0,
          tint = 0,
          peak = 0,
          outside = 0;
        // The blades pivot in viewport space, but the corners and lamps belong to the room.
        const s = Math.min(w / 1440, h / 900),
          left = (w - 1440 * s) / 2,
          top = (h - 900 * s) / 2,
          cy = h / 2 - 900 * s * 0.034;
        const lightLevels = [
          [1066, 150],
          [918, 224],
          [986, 308],
          [810, 445],
        ].map(([u, v]) => {
          const x = Math.floor(left + u * s),
            y = Math.floor(top + v * s);
          return data[4 * (y * w + x)];
        });
        const center = [],
          corners = [];
        for (let y = 0; y < h; y += 3) {
          for (let x = 0; x < w; x += 3) {
            const k = (y * w + x) * 4,
              v = data[k];
            tint = Math.max(
              tint,
              Math.abs(v - data[k + 1]),
              Math.abs(v - data[k + 2]),
            );
            peak = Math.max(peak, v);
            const roomX = Math.abs(x - w / 2) / (1440 * s),
              roomY = Math.abs(y - h / 2) / (900 * s);
            if (roomX < 0.5 && roomY < 0.5) {
              if (v > 15) visible++;
              if (roomX > 0.42 && roomY > 0.42) corners.push(v);
            }
            const dx = Math.abs(x / w - 0.5),
              dy = Math.abs((y - cy) / h);
            if (
              Math.hypot(dx * w, dy * h) >
              0.18 * Math.hypot(0.5 * w, 0.534 * h)
            )
              outside = Math.max(outside, v);
            if (dx < 0.014 && dy < 0.005) center.push(v);
          }
        }
        const radii = Array.from({ length: 16 }, (_, i) => {
          const theta = (i * Math.PI) / 8;
          for (let r = 0; r < Math.min(w, h) * 0.46; r++) {
            const x = Math.floor(w / 2 + r * Math.cos(theta));
            const y = Math.floor(cy + r * Math.sin(theta));
            if (data[(y * w + x) * 4] <= 14) return r;
          }
          return Infinity;
        });
        // On a circle beyond the first opening only the eight narrow seams should be visible.
        const ring = Array.from({ length: 360 }, (_, i) => {
          const theta = (i * Math.PI) / 180,
            r = Math.min(w, h) * 0.39;
          let peak = 0;
          for (let j = 0; j < 8; j++) {
            const a = theta + (j * Math.PI) / 1440;
            const x = Math.floor(w / 2 + r * Math.cos(a)),
              y = Math.floor(cy + r * Math.sin(a));
            peak = Math.max(peak, data[(y * w + x) * 4]);
          }
          return peak;
        });
        const seams = ring.filter(
          (v, i) => v >= 20 && ring[(i + 359) % 360] < 20,
        ).length;
        const dark = ring.filter((v) => v <= 14).length;
        return {
          visible,
          tint,
          peak,
          outside,
          center,
          corners,
          lightLevels,
          radii,
          seams,
          dark,
        };
      }),
    );
  }
  const [, first, recoil, mid, wide, late, room, lamps] = samples;
  assert(
    samples.every((s) => s.tint <= 6),
    "开眼后出现偏色",
  );
  assert(
    samples.slice(0, 6).every((s) => s.peak <= Math.max(48, room.peak + 2)),
    "叶片开启时出现额外强光",
  );
  assert(
    mid.visible < wide.visible && wide.visible < late.visible,
    "视野没有逐步展开",
  );
  assert(
    mid.corners.every((v) => v <= 48) &&
      mid.corners.filter((v) => v <= 14).length > mid.corners.length * 0.9,
    "半开时四角透出房间",
  );
  assert(
    room.corners.some((v) => v > 15),
    "全开后四角仍有遮挡",
  );
  assert(room.peak < 80, `序章睁眼后的轮廓没有虚化，峰值 ${room.peak}`);
  assert.deepEqual(lamps.corners, room.corners, "灯亮后背景抖动或有噪声");
  for (const [i, level] of lamps.lightLevels.entries()) {
    assert(
      level > room.lightLevels[i] + 10,
      `虚化的白色轮廓中第 ${i + 1} 处折射应在原位亮起，灰度 ${room.lightLevels[i]} → ${level}`,
    );
  }
  if (!reduced) {
    assert(first.visible > 0 && recoil.visible > 0, "试开与回退应显示轮廓");
    for (const s of [first, recoil]) {
      assert.equal(s.seams, 8, "试开与回退时应能辨认八道叶片接缝");
      assert(s.dark > 320 && s.outside <= 48, "叶片遮挡区过亮或出现连续外圈");
    }
    console.log(
      "试开与回退时的接缝数",
      first.seams,
      recoil.seams,
      "遮挡区最高灰度",
      first.outside,
    );
    assert.deepEqual(
      late.center,
      room.center,
      "完全睁开时环境光有变化或机位移动",
    );
  } else {
    assert(first.visible < recoil.visible, "减少动效时发生回退");
  }
  console.log(
    `开眼像素检查通过，${reduced ? "减少动效" : "正常动效"}，可见采样点 ${samples.map((s) => s.visible).join(" → ")}`,
  );
}

async function checkTrail(page) {
  // Away from the guide lights, measure the tail and the stationary cursor separately.
  const level = (x) =>
    page.locator("#iris").evaluate((canvas, x) => {
      const pixels = canvas
        .getContext("2d")
        .getImageData(x - 5, 75, 11, 11).data;
      let blue = 0;
      for (let i = 2; i < pixels.length; i += 4) blue += pixels[i];
      return blue / 121;
    }, x);
  await page.mouse.move(40, 80);
  await page.clock.fastForward(600);
  const base = await level(148);
  await page.mouse.move(245, 80);
  await page.clock.fastForward(32);
  const start = await level(148);
  await page.clock.fastForward(93);
  const mid = await level(148);
  await page.clock.fastForward(125);
  const end = await level(148);
  assert(
    start > mid && mid > base + 1 && end === base,
    `拖尾消散异常 ${base}, ${start}, ${mid}, ${end}`,
  );
  assert((await level(245)) > base + 10, "拖尾消失时定位光也消失");
  // Keep the 11px sample clear of the active brush's 48px glow.
  await page.mouse.move(60, 80);
  await page.mouse.down();
  await page.clock.fastForward(32);
  assert.equal(await level(148), base, "按下后残留悬停拖尾");
  await page.mouse.up();
  await page.keyboard.press("Escape");
  await page.clock.runFor(32);
  console.log(
    "拖尾蓝通道均值，背景、移动后 32 / 125 / 250 毫秒",
    [base, start, mid, end].map((v) => v.toFixed(1)),
  );
}

async function standalone(page) {
  await page.goto(file("dist/awakening.html"));
  await expectWordless(page, "独立开场");
  await checkTrail(page);
  assert(await page.isHidden("#exitEye"));
  // 分别跨过原来的文字提示和辅助弧出现时间，避免只检查首帧。
  for (const seconds of [8, 16]) {
    await page.clock.fastForward(8000);
    await expectWordless(page, `等待 ${seconds} 秒`);
  }
  await page.click("#iris");
  await expectWordless(page, "只点击");
  for (const [label, turns, scale] of [
    ["半圈", 0.49],
    ["重复绕圈", 2],
    ["半径过小", 1, 0.48],
  ]) {
    await draw(page, turns, scale);
    await expectWordless(page, label);
    await page.clock.fastForward(350);
    await expectWordless(page, `${label}反馈期间`);
  }
  await draw(page, -0.967);
  await expectWordless(page, "逆时针留小缺口", "iris");
  await page.clock.fastForward(2000);
  await expectWordless(page, "光圈启动中", "iris");
  await page.clock.fastForward(8000);
  await expectPhase(page, "open", "光圈开启");
  assert(await page.isHidden("#eyeAgain"));
  assert(await page.isHidden("#eyeReturn"));
  await page.keyboard.press("Escape");
  await expectWordless(page, "重玩");
  await draw(page, 1);
  await checkOpening(page);
  await expectWordless(page, "全开后等待", "iris");
  await page.clock.fastForward(500);
  await expectPhase(page, "open", "重玩后开启");
  await page.setViewportSize({ width: 1536, height: 480 });
  await page.keyboard.press("Escape");
  await draw(page, 1);
  await checkOpening(page);
  await page.setViewportSize({ width: 1024, height: 700 });
  console.log(
    "独立序章通过无字等待、错误笔画、反向缺口、开启、重玩和超宽屏检查。",
  );
}

async function handbook(page) {
  await page.goto(file("光合作用·关卡手册.html"));
  await page.fill("#note", "测试");
  await page.click("#playEye");
  await expectWordless(page, "手册试演");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await page.locator("#awakening").waitFor({ state: "hidden" });
  assert.equal(await page.textContent("#name"), "苏醒");
  await page.click('#tabs [data-i="4"]');
  assert(await page.isVisible("#playMore"));
  assert.match(await page.innerText("#extra"), /12 秒分镜/);
  await page.reload();
  assert.equal(await page.inputValue("#note"), "测试");
  await page.fill("#note", "");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.click("#playEye");
  await draw(page, 1);
  await checkOpening(page);
  await expectPhase(page, "iris", "手机宽度画圆");
  await page.click("#exitEye");
  assert(await page.isHidden("#awakening"));
  await page.click("#playEye");
  await page.clock.fastForward(10000);
  await expectWordless(page, "退出后重新试演，不受上次动画影响");
  await page.click("#exitEye");
  console.log("手册通过键盘隔离、退出、切章、批注持久化和手机宽度检查。");
}

async function reducedTouch(page) {
  await page.goto(
    file(handbookMode ? "光合作用·关卡手册.html" : "docs/index.html"),
  );
  assert(
    await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
  );
  if (handbookMode) await page.tap("#playEye");
  await expectWordless(page, "减少动效模式开场");
  await draw(page, 1, 1, true);
  await checkOpening(page, true);
  await page.clock.fastForward(500);
  if (!handbookMode) {
    await page.clock.runFor(48);
    assert(await page.isVisible("#boundaryView"), "序章应自动进入边界");
    assert.equal(await page.getAttribute("#boundary", "data-phase"), "observe");
    console.log("序章自动衔接边界、无手动下一章按钮通过。");
    return;
  }
  await expectPhase(page, "open", "减少动效模式触摸画圆");
  await page.tap("#eyeReturn");
  assert(await page.isHidden("#awakening"));
  assert.equal(await page.textContent("#name"), "苏醒");
  assert(await page.isVisible("#playEye"));
  console.log("减少动效模式通过触屏绘制和返回手册检查。");
}

(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  try {
    const page = await newPage(browser);
    await standalone(page);
    if (handbookMode) await handbook(page);
    await page.close();
    const mobile = await newPage(browser, {
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    await reducedTouch(mobile);
    assert.deepEqual(errors, [], "页面发生脚本错误");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
