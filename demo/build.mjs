import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url)));
const { outputFiles } = await build({
  absWorkingDir: root, entryPoints: ["demo/main.js"], bundle: true, minify: true,
  format: "iife", platform: "browser", target: "es2022", write: false,
  define: { VERSION: JSON.stringify(pkg.version) }
});
const template = await readFile(new URL("template.html", import.meta.url), "utf8");
const script = outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
await writeFile(new URL("leaderboard.html", import.meta.url),
  template.replace("<!-- bundle -->", () => "<script>" + script + "</script>"));
