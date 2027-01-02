// Build a self-contained story or a separate developer preview. Both use
// the same pen, scoring, vision, WebGL and wall-note code.
const fs = require("node:fs");
const path = require("node:path");
const base = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(base, file), "utf8");
// Supply the local GLB as a build argument. Never put a machine path or the
// separately licensed source asset into the public game tree.
const args = process.argv.slice(2);
const release = args.includes("--release");
const preview = args.includes("--preview");
const source = args.find((arg) => !arg.startsWith("--"));
// A checkout needs no second copy of the third-party binary. Before writing
// the entry point, recover the hash-pinned payload from the prior release.
function embedded() {
  const previous = read("docs/index.html");
  const model = previous.match(
    /<script id="naiwa" type="application\/octet-stream">([A-Za-z0-9+/=]+)<\/script>/,
  );
  if (!model)
    throw Error("Missing original model: pass the path to naiwa-refined.glb.");
  return Buffer.from(model[1], "base64");
}
const asset = source
  ? fs.readFileSync(source)
  : release || preview
    ? embedded()
    : null;
if (
  asset &&
  require("node:crypto").createHash("sha256").update(asset).digest("hex") !==
    "fcaa402880a2a2931aae53f764e723535ef1e2c611982ed50b727a89ef527a98"
) {
  throw Error(
    "This animation rig requires the naiwa-refined.glb static refinement.",
  );
}
const credit = `<!--
奶蛙 · 静态模型 / naiwa-refined.glb · gyz6666/naiwa-static-model
https://github.com/gyz6666/naiwa-static-model
https://github.com/gyz6666/naiwa-static-model/blob/HEAD/LICENSE.md
模型、渲染图和内嵌的模型仅供学习、练习及非商业使用。角色形象权利归相应权利人所有。
Model and renders: learning/practice and non-commercial use only. Character rights remain with their respective owners.
The Three.js license does not apply to the embedded model.
-->`;
const game = (name) => read("src/game/" + name + ".js");
const shared =
  [
    "route",
    "shapes",
    "viewport",
    "brush",
    "stroke",
    "botany",
    "shard",
    "vision",
    "dewdrop",
    "water",
    "refraction",
    "morse",
    "noise",
    "monitor",
    "observe",
    "motion",
  ]
    .map(game)
    .join("\n") +
  // Keep the original loop and camera tracker. Take over the approach before
  // the old exit turn without editing the published chapter's choreography.
  `\nconst {glassFissure,fractureLine}=(()=>{
    ${game("glass")}
    return {glassFissure,fractureLine};
  })();
  const {windInBasin,autumnLeaf,sunlight,focusNear,approach}=(()=>{
    ${game("encounter")}
    return {windInBasin,autumnLeaf,sunlight,focusNear,approach(age,origin){
      departureTime=origin;encounter(age);
    }};
  })();\n`;
const repair = game("boundary").match(/function repair\([\s\S]*?\n\}/)?.[0];
if (!repair) throw Error("Missing shared repair animation");
const code = read("src/passage/main.js").replace(
  "/*ROOM_ART*/",
  () => shared + "\n" + repair,
);
const js = require("esbuild").buildSync({
  stdin: {
    contents: code,
    resolveDir: path.join(base, "src/passage"),
    sourcefile: "passage.js",
  },
  define: { __PREVIEW__: JSON.stringify(!release) },
  bundle: true,
  write: false,
  minify: true,
  legalComments: "none",
  target: "es2020",
}).outputFiles[0].text;
const { jpg, dedication, letter, player } = require("./build-game.cjs");
const headStyle =
  read("src/game/viewport.css") + "\n" + read("src/passage/paper.css");
const shell = read("src/passage/shell.html");
const page = release
  ? shell.replace('<dialog open id="play"', '<dialog data-story id="play"')
  : shell;
const html = page
  .replace("<!--source-->", () => dedication + (asset ? credit : ""))
  .replace("</head>", () => `<style>${headStyle}</style></head>`)
  .replace(
    "向阳机体",
    release ? "看见" : asset ? "奶蛙 · 第一次站起来" : "向阳机体",
  )
  .replace("<!--script-->", () =>
    asset
      ? `<script id="naiwa" type="application/octet-stream">${asset.toString("base64")}</script><!--script-->`
      : "<!--script-->",
  )
  .replace("<!--letter-->", () => (release ? player : letter))
  .replace("<!--credits-->", () => read("src/passage/credits.html"))
  .replace("ROOM_JPEG", () => jpg)
  .replace(
    "<!--script-->",
    () =>
      `<script>/* ${read("node_modules/three/LICENSE")} */\n${js.replaceAll("</script", "<\\/script")}</script>`,
  );
fs.mkdirSync(path.join(base, "dist"), { recursive: true });
const outputs = release
  ? ["docs/index.html"]
  : asset
    ? ["dist/naiwa.html"]
    : ["dist/stand.html"];
if (release) fs.mkdirSync(path.join(base, "docs"), { recursive: true });
// Normalize line endings and trailing blanks in bundled shader sources.
const output = html.replace(/\r\n/g, "\n").replace(/[ \t]+$/gm, "");
for (const file of outputs) fs.writeFileSync(path.join(base, file), output);
