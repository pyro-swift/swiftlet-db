import { build } from "esbuild";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
// Bundle the measured release, not unreleased code with the same package version.
const revision = "8d4ac04858a3129908dcd7955f2c2e03b1cb07ea";
const temp = await mkdtemp(join(tmpdir(), "swiftlet-demo-release-"));
try {
  const archive = execFileSync("git", ["archive", revision, "src", "package.json"], { cwd: root });
  execFileSync("tar", ["-xf", "-", "-C", temp], { input: archive });
  const pkg = JSON.parse(await readFile(join(temp, "package.json")));
  const { outputFiles } = await build({
    absWorkingDir: root, entryPoints: ["demo/main.js"], bundle: true, minify: true,
    format: "iife", platform: "browser", target: "es2022", write: false,
    alias: { "swiftlet-db": join(temp, "src/index.ts") },
    define: { VERSION: JSON.stringify(pkg.version) }
  });
  const template = await readFile(new URL("template.html", import.meta.url), "utf8");
  const script = outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  await writeFile(new URL("leaderboard.html", import.meta.url),
    template.replace("<!-- bundle -->", () => "<script>" + script + "</script>"));
} finally {
  await rm(temp, { recursive: true, force: true });
}
