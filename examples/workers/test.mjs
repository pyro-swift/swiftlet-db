import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const extension = fileURLToPath(new URL("out/mv3/", import.meta.url));
const profile = await mkdtemp(join(tmpdir(), "swiftlet-worker-"));
const server = createServer(async (req, res) => {
  if (req.url === "/query-worker.js") {
    res.writeHead(200, { "Content-Type": "text/javascript" });
    res.end(await readFile(new URL("out/query-worker.js", import.meta.url)));
  } else {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<title>Worker test</title>");
  }
});
let context;
const launch = () => chromium.launchPersistentContext(profile, {
  channel: "chromium", headless: true,
  args: ["--disable-extensions-except=" + extension, "--load-extension=" + extension]
});
try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  context = await launch();
  const background = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
  const popup = new URL("popup.html", background.url()).href;
  let page = await context.newPage();
  await page.goto(popup);
  const send = (p, type) => p.evaluate(t => chrome.runtime.sendMessage(t), type);
  assert.deepEqual((await send(page, "top")).rows, []);
  await Promise.all([send(page, "add"), send(page, "add")]);
  const expected = (await send(page, "top")).rows;
  assert.equal(expected.length, 2);
  await context.close();
  context = await launch();
  page = await context.newPage();
  await page.goto(popup);
  assert.deepEqual((await send(page, "top")).rows, expected);
  await page.goto("http://127.0.0.1:" + server.address().port);
  const deliveries = await page.evaluate(() => new Promise((resolve, reject) => {
    const worker = new Worker("./query-worker.js", { type: "module" });
    const results = [];
    worker.onerror = event => reject(new Error(event.message));
    worker.onmessage = ({ data }) => {
      results.push(data);
      if (results.length === 2) { worker.terminate(); resolve(results); }
    };
    worker.postMessage([{ id: "a", score: 1 }, { id: "b", score: 9 }]);
  }));
  assert.deepEqual(deliveries, [{ rows: [] }, { rows: [{ id: "b", score: 9 }, { id: "a", score: 1 }] }]);
  console.log("PASS MV3 saves survive browser restart; worker posts sorted results");
} finally {
  await context?.close();
  server.close();
  await rm(profile, { recursive: true, force: true });
}
