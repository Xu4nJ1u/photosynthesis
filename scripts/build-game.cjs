const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const source = path.join(root, "src/game");
const read = (file) =>
  fs.readFileSync(path.join(source, file), "utf8").replaceAll("\r\n", "\n");
const jpg = fs
  .readFileSync(path.join(source, "room-wastes.jpg"))
  .toString("base64");
const assemble = (source) =>
  source.replace(
    /\/\*(BRUSH|BLADES|STROKE|ROUTE|EDGES|MORSE|SHAPES|VISION|BOTANY|HAND|MIRROR|OBSERVE|MOTION|ENCOUNTER|VIEWPORT|MONITOR|FRAGMENTS|GLASS|REFRACTION|SHARD|DEWDROP|WATER|REFLECTION|NOISE)\*\//g,
    (_, module) => read(module.toLowerCase() + ".js"),
  );
const prologue = assemble(
  read("awakening.html")
    .replace("/*LIGHT_FX*/", () => read("light.js"))
    .replace("/*MECHANICAL_IRIS*/", () => read("iris.js")),
);
const text = read("letter.txt").trim().replaceAll("\r\n", "\n");
if (text.includes("--")) throw Error("信件中不能包含 HTML 注释分隔符");
const dedication = `\n<!-- 幸得先生予光，得以循心而生，向光而长。 -->\n<!--\n${text}\n-->\n`;
const body = text
  .split(/\n\s*\n/)
  .map((line) => {
    const escaped = line
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    return `<p>${escaped}</p>`;
  })
  .join("\n");
const letter = read("letter.html").replace("<!--LETTER_TEXT-->", () => body);
const journey = assemble(read("journey.js"));
const controller = assemble(read("boundary.js")).replace(
  "/*JOURNEY_JS*/",
  () => journey,
);
const boundary = read("boundary.html")
  .replace("<!--JOURNEY-->", () => read("journey.html"))
  .replace("<!--LETTER-->", () => letter)
  .replace("/*BRUSH_CHAPTER*/", () => controller);
function page(title, part, note = dedication) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">${note}<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="icon" href="data:,"><style>body{margin:0;background:#03090a}${read("viewport.css")}</style></head><body><img id="scene" hidden alt="" src="data:image/jpeg;base64,${jpg}">${part}</body></html>`;
}
// Kept in dist for the historic 2D tests, never the public index.
const player = (prologue + boundary).replaceAll("退出试演", "退出");
const names = ["苏醒", "边界", "明暗", "杂音", "萌芽", "流动", "重构", "新生"];
function chapterPage(stage) {
  return page(`光合作用 · ${names[stage]}`, boundary).replace(
    "<body>",
    `<body data-chapter="${stage}">`,
  );
}
function buildGame() {
  fs.mkdirSync(path.join(root, "docs"), { recursive: true });
  fs.mkdirSync(path.join(root, "dist"), { recursive: true });
  for (const [file, html] of [
    ["dist/legacy.html", page("光合作用", player)],
    ["dist/awakening.html", page("光合作用 · 苏醒", prologue, "")],
    ["dist/boundary.html", page("光合作用 · 边界", boundary)],
    ...names
      .slice(2)
      .map((_, i) => [`dist/chapter-${i + 2}.html`, chapterPage(i + 2)]),
  ])
    fs.writeFileSync(path.join(root, file), html);
}
module.exports = {
  buildGame,
  player,
  letter,
  prologue,
  boundary,
  jpg,
  dedication,
};
if (require.main === module) buildGame();
