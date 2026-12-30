process.chdir(require("node:path").resolve(__dirname, "../dist"));
const { chromium } = require("playwright-core"),
  { pathToFileURL } = require("url"),
  assert = require("assert/strict");
(async () => {
  let browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--allow-file-access-from-files"],
  });
  try {
    let page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      offline: true,
    });
    let err = [];
    page.on("pageerror", (e) => err.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") err.push(m.text());
    });
    await page.goto(pathToFileURL("scene.html").href);
    await page
      .waitForSelector("#wait", { state: "hidden", timeout: 35000 })
      .catch(() => {
        throw Error("Startup: " + err.join(" "));
      });
    await page.screenshot({ path: "标题.png" });
    await page.keyboard.press("h");
    await page.waitForTimeout(850);
    await page.screenshot({ path: "电影风实机.png" });
    if (process.argv.includes("--shot")) {
      assert.deepEqual(err, []);
      return;
    }
    await page.mouse.move(840, 440);
    await page.mouse.down();
    await page.mouse.move(1220, 445);
    await page.mouse.up();
    await page.waitForTimeout(920);
    await page.screenshot({ path: "机械臂.png" });
    await page.keyboard.press("h");
    await page.click("#start");
    await page.waitForTimeout(1800);
    await page.keyboard.press("Space");
    await page.waitForSelector("body.shut");
    console.log("Offline start and close OK");
    await page.mouse.move(440, 400);
    await page.mouse.down();
    await page.mouse.move(760, 480);
    await page.mouse.move(590, 320);
    await page.mouse.up();
    assert.equal(
      await page.locator("#note").innerText(),
      "围着光点画一圈，别重复描线。",
    );
    console.log("Scribble rejected");
    await page.click("#next");
    await page.waitForSelector("body.observe");
    await page.click("#next");
    for (let i = 0; i <= 52; i++) {
      let a = (i * Math.PI * 2) / 52;
      await page.mouse.move(
        736 + (192 + 10 * Math.sin(a * 6)) * Math.cos(a),
        407 + 180 * Math.sin(a),
      );
      if (!i) await page.mouse.down();
    }
    await page.mouse.up();
    await page.waitForSelector("body.done", { timeout: 15000 });
    console.log("Freehand ellipse accepted, eyes reopened");
    await page.click("#next");
    await page.waitForSelector("body.observe");
    await page.click("#back");
    await page.waitForSelector("body.cover");
    assert.deepEqual(err, []);
    console.log("Replay OK. No page or console errors.");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
