import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL(".", import.meta.url));
await mkdir(new URL("./out/mv3/", import.meta.url), { recursive: true });
await build({
  absWorkingDir: dir, entryPoints: ["query-worker.js", "mv3/service-worker.js"],
  outdir: "out", outbase: ".", format: "esm", platform: "browser", bundle: true
});
for (const name of ["manifest.json", "popup.js", "popup.html"]) {
  await copyFile(new URL("mv3/" + name, import.meta.url), new URL("out/mv3/" + name, import.meta.url));
}
