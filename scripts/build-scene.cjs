const fs = require("fs");
process.chdir(require("node:path").resolve(__dirname, ".."));
const js = require("esbuild").buildSync({
  entryPoints: ["src/scene/main.js"],
  bundle: true,
  write: false,
  minify: true,
  legalComments: "none",
  target: "es2020",
}).outputFiles[0].text;
const license = fs.readFileSync("node_modules/three/LICENSE", "utf8");
const html = fs
  .readFileSync("src/scene/shell.html", "utf8")
  .replace(
    "<!--game-->",
    () =>
      `<script>/* ${license} */\n${js.replaceAll("</script", "<\\/script")}</script>`,
  );
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync("dist/scene.html", html);
