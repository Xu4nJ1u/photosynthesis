// Run after node scripts/build-passage.cjs. Single player path, offline only.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");
const root = path.resolve(__dirname, "..");
const shape = new Function(
  "const {sin,cos,hypot,abs,PI}=Math,T=2*PI;" +
    ["route", "shapes"]
      .map((m) =>
        fs.readFileSync(path.join(root, "src/game", m + ".js"), "utf8"),
      )
      .join("\n") +
    ";return shape",
)();
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  const errors = [];
  try {
    const story = process.argv.includes("--story");
    const p = await b.newPage({
      viewport: story
        ? { width: 1120, height: 700 }
        : { width: 960, height: 600 },
      offline: true,
    });
    p.on("pageerror", (e) => {
      errors.push(e.stack);
      console.error(e);
    });
    p.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text());
        console.error(m.text().slice(0, 500));
      }
    });
    const prefix = path.join(root, "dist", "passage-" + Date.now());
    const snap = async (label) => {
      if (process.argv.includes("--frames"))
        await p.screenshot({
          path: prefix + "-" + label + ".jpg",
          quality: 90,
        });
    };
    console.log(prefix);
    await p.clock.install({ time: new Date(2026, 0, 1) });
    await p.clock.pauseAt(new Date(2026, 0, 1, 0, 1));
    const original = story || process.argv.includes("--naiwa");
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await p.goto(
      pathToFileURL(
        path.join(
          root,
          story
            ? "docs/index.html"
            : original
              ? "dist/naiwa.html"
              : "dist/stand.html",
        ),
      ).href,
    );
    if (original) assert(await p.locator("#naiwa").count());
    const phase = () => p.getAttribute("#play", "data-phase");
    const advance = (ms) => p.clock.fastForward(ms);
    async function check(name) {
      assert.deepEqual(errors, []);
      assert.equal(await phase(), name);
      console.log(name);
      await snap(name);
    }
    async function trace(n, x, y, r) {
      const pts = shape(n).filter((_, i) => i % 4 === 0);
      for (let i = 0; i < pts.length; i++) {
        const [a, c] = pts[i];
        await p.mouse.move(((x + r * a) * 2) / 3, ((y + r * c) * 2) / 3);
        if (!i) await p.mouse.down();
      }
      await p.mouse.up();
      assert.equal(await phase(), "snap");
      await advance(1500);
    }
    await advance(70);
    if (story) {
      const { opening, play } = require("./journey.cjs");
      assert.deepEqual(
        await p
          .locator("dialog[open]")
          .evaluateAll((ds) => ds.map((d) => d.id)),
        ["awakening"],
      );
      await opening(p);
      for (const n of [2, 3, 4]) await play(p, n, false, true);
      await p.setViewportSize({ width: 960, height: 600 });
      await p.clock.runFor(70);
      await p.keyboard.press("m");
      await p.keyboard.press("Enter");
      console.log("Opening through Sprout -> Flow, no preview skips");
    }
    await check("observe");
    await p.clock.runFor(620);
    assert(
      +(await p.getAttribute("#play", "data-trail")) > 4,
      "tracking the flight",
    );
    // A tap and a circular loop must not bring the robot to its feet.
    await p.mouse.click(610, 265);
    for (const [i, [a, c]] of shape(0).entries()) {
      if (i % 10) continue;
      await p.mouse.move(615 + 98 * a, 262 + 98 * c);
      if (!i) await p.mouse.down();
    }
    await p.mouse.up();
    assert.equal(await phase(), "observe");
    await trace(5, 929, 397, 208);
    await check("reveal");
    await advance(3640);
    await check("done");
    await advance(3140);
    await snap("approach");
    await advance(303);
    // No click, trace or keyboard input from here until the free walk.
    await check("rise");
    await advance(1250);
    await snap("knees");
    await advance(1760);
    await snap("fingertip");
    await advance(1350);
    await snap("flutter");
    await advance(2040);
    await snap("push");
    await advance(740);
    await snap("heave");
    await advance(1130);
    await snap("standing");
    await advance(1140);
    await advance(70);
    await check("walk");
    // Turn with a drag, step around the chair, then walk the central aisle.
    const drag = async (dx, dy) => {
      await p.mouse.move(850, 300);
      await p.mouse.down({ button: "right" });
      await p.mouse.move(850 + dx, 300 + dy);
      await p.mouse.up({ button: "right" });
    };
    if (original && !story) {
      await p.keyboard.press("n");
      await advance(120);
      await snap("note");
      await p.mouse.click(483, 315);
      assert(await p.isVisible("#lightLetter"), "tap the note");
      await p.keyboard.press("Escape");
      await advance(50);
      assert(await p.isHidden("#lightLetter"));
      // At the railing the old flat backdrop showed its corners, and the
      // ceiling overhang cut a black bar across the upper part of the sky.
      await p.keyboard.press("v");
      for (const [yaw, pitch, label] of [
        [0, 0, "window"],
        [0, 1.07, "above"],
        [-1.18, 0.36, "left"],
        [1.18, 0.36, "right"],
        [0, -0.74, "below"],
      ]) {
        await p.keyboard.press("v");
        await drag((yaw * 600) / 3.7, (-pitch * 600) / 3.7);
        await advance(100);
        await snap(label);
        if (label === "above") {
          const bands = await p.locator("#eye").evaluate((c) => {
            const rgb = c
              .getContext("2d")
              .getImageData(330, 338, 300, 200).data;
            let warm = 0;
            for (let i = 0; i < rgb.length; i += 4)
              if (rgb[i] > 115 && rgb[i] > rgb[i + 2] + 12) warm++;
            return warm / 60000;
          });
          assert(bands > 0.8, `window sky obscured: ${bands}`);
        }
      }
      await p.keyboard.press("p");
    } else await drag((-Math.PI * 600) / 3.7, 0);
    async function move(key, frames) {
      await p.keyboard.down(key);
      // Follow the same world-space route for the short-legged GLB and the robot.
      const count = original ? Math.round((frames * 3.85) / 2.52) : frames;
      for (let i = 0; i < count; i++) await advance(125);
      await p.keyboard.up(key);
    }
    await move("a", 4);
    await move("w", 9);
    await move("d", 3);
    await move("w", 20);
    await move("a", 4);
    await advance(20);
    await snap("rear");
    // Wipe with NDC rays, then approach the door from the same side of the room.
    await p.mouse.move(410, 170);
    await p.mouse.down();
    for (let k = 0; k < 8; k++) {
      await p.mouse.move(k % 2 ? 335 : 640, 130 + k * 52, { steps: 4 });
    }
    await p.mouse.up();
    for (let i = 0; i < 16; i++) await advance(125);
    await snap("reflection");
    const clear = await p.evaluate((original) => {
      const c = document.querySelector("#eye"),
        g = c.getContext("2d"),
        a = g.getImageData(405, 242, 150, 190).data;
      let n = 0;
      for (let i = 0; i < a.length; i += 4)
        if (
          original
            ? a[i] > 155 && a[i + 1] > 102 && a[i] - a[i + 2] > 84
            : a[i + 1] - a[i] > 34 && a[i + 2] - a[i] > 17
        )
          n++;
      return n;
    }, original);
    assert(clear > (original ? 650 : 24), `mirror actor missing: ${clear}`);
    await p.keyboard.down("Enter");
    await advance(1400);
    await p.keyboard.up("Enter");
    assert(await p.isVisible("#lightLetter"), "at mirror");
    await p.click("#foldLetter", { force: true });
    if (story) {
      // Walk along the rear wall. The note is optional, not a door switch.
      await move("d", 7);
      await move("w", 3);
      await drag(-36, 9); // Aim at the paper, not the structural rib beside it.
      await advance(100);
      await snap("wall-note");
      await p.keyboard.press("e");
      assert(
        await p.isVisible("#lightLetter"),
        "read the wall note from the aisle",
      );
      const paragraphs = fs
        .readFileSync(path.join(root, "src/game/letter.txt"), "utf8")
        .trim()
        .split(/\r?\n\s*\r?\n/);
      assert.deepEqual(
        await p.locator("#lightLetter p").allTextContents(),
        paragraphs,
      );
      await p.keyboard.press("Escape");
      await advance(60);
      assert(await p.isHidden("#lightLetter"));
      await drag(36, -9);
      await move("s", 3);
      await move("d", 8);
    } else await move("d", 15);
    await advance(50);
    await snap("door");
    await move("w", 11);
    await check("walk");
    const status = (key) => p.getAttribute("#play", "data-" + key);
    assert.equal(await status("power"), "off");
    await p.keyboard.press("e");
    await advance(100);
    await snap("denied");
    await p.mouse.click(480, 300);
    await p.keyboard.press("Space");
    await move("w", 7);
    assert.equal(await status("door"), "closed");
    assert.equal(await phase(), "walk");
    // Walk back down the aisle rather than using a teleport to solve it.
    await move("a", 10);
    await move("s", 20);
    await drag((Math.PI * 300) / 3.7, (0.5 * 600) / 3.7);
    await advance(120);
    await snap("generator");
    await p.keyboard.press("e");
    await advance(260);
    await check("tune");
    await p.mouse.click(256, 414, { button: "right" });
    await advance(110);
    await advance(110);
    assert.equal(await status("dials"), "032");
    await p.keyboard.press("Escape");
    await advance(100);
    assert.equal(await phase(), "walk");
    await p.mouse.click(474, 312);
    await advance(260);
    assert.equal(await status("dials"), "032");
    await p.keyboard.press("2");
    await p.mouse.click(704, 414);
    await advance(110);
    await advance(110);
    assert.equal(await status("power"), "off");
    assert.equal(await status("dials"), "003");
    await p.mouse.click(704, 414);
    await advance(110);
    await advance(110);
    assert.equal(await status("power"), "starting");
    await snap("aligned");
    for (let i = 0; i < 18; i++) await advance(120);
    assert.equal(await phase(), "walk");
    assert.equal(await status("power"), "live");
    await snap("online");
    await drag((-Math.PI * 300) / 3.7, (-0.5 * 600) / 3.7);
    await move("w", 14);
    await move("d", 10);
    await advance(100);
    assert.equal(await status("door"), "closed");
    await snap("powered");
    await p.keyboard.press("e");
    for (let i = 0; i < 19; i++) await advance(130);
    assert.equal(await status("door"), "open");
    await snap("open");
    await check("walk");
    // Returning from the generator leaves us approximately 3.8 units inside
    // the hatch. Actually cross the threshold before expecting the blackout.
    await move("w", 15);
    await check("failure");
    await advance(2500);
    await snap("loss");
    await advance(5200);
    assert.equal(await phase(), "credits");
    await snap("blackout");
    const roll = p.locator("#credits [data-roll]");
    const timing = await roll.evaluate((el) => {
      const [animation] = el.getAnimations();
      animation.pause();
      const { delay, duration, iterations } = animation.effect.getTiming();
      animation.currentTime = delay - 1;
      const start = el.getBoundingClientRect().top;
      animation.currentTime = delay + 8000;
      const after = el.getBoundingClientRect().top;
      return { delay, duration, iterations, start, after };
    });
    assert.equal(timing.delay, 3000);
    assert.equal(timing.iterations, 1);
    assert(timing.start >= 599 && timing.after < timing.start);
    assert.equal(await roll.locator("article:nth-of-type(2) h3").count(), 8);
    assert((await roll.textContent()).includes("ChatGPT 6.3 Astra"));
    assert.equal(
      await roll.locator("footer p:last-child").textContent(),
      "于是就有了这个圆。",
    );
    await roll.evaluate((el) => el.getAnimations()[0].play());
    await p.keyboard.press("Space");
    assert.equal(
      await roll.evaluate((el) => el.getAnimations()[0].playState),
      "paused",
    );
    await snap("credits");
    await p.mouse.click(500, 260);
    assert.equal(
      await roll.evaluate((el) => el.getAnimations()[0].playState),
      "running",
    );
    await roll.evaluate((el) => el.getAnimations()[0].finish());
    await p.waitForSelector("#credits[hidden]", {
      state: "attached",
      timeout: 5000,
    });
    await advance(4500);
    await check("end");
    assert(await roll.isHidden());
    assert(
      await p.evaluate(() => {
        const c = document.querySelector("#eye");
        return c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height)
          .data.every((v, i) => i % 4 === 3 || v === 0);
      }),
    );
    assert.deepEqual(errors, []);
    console.log("Exit and blackout OK");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
