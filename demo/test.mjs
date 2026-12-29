import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true });
  await page.goto(new URL("leaderboard.html", import.meta.url).href);
  const rows = page.locator("#board tr");
  const board = () => rows.evaluateAll(rr => rr.map(r =>
    Array.from(r.cells, c => Number(c.textContent.replaceAll(",", "")))));
  assert.equal(await rows.count(), 10);
  assert.equal(await page.locator("#rows").inputValue(), "100000");
  assert.equal(await page.locator("#timing").innerText(), "No samples yet");
  const before = await board();
  await page.getByRole("button", { name: "Step once" }).click();
  const after = await board();
  assert.ok(after[0][2] > before[0][2]);
  assert.ok(after.every((r,i) => !i || after[i-1][2] >= r[2]));
  assert.equal(await page.locator("#count").innerText(), "1");
  assert.match(await page.locator("#timing").innerText(), /ms$/);
  await page.locator("#rows").selectOption("1000");
  assert.equal(await page.locator("#count").innerText(), "0");
  await page.locator("#rate").selectOption("30");
  await page.getByRole("button", { name: "Start stream" }).click();
  await page.waitForFunction(() => Number(document.getElementById("count").textContent) >= 3);
  await page.getByRole("button", { name: "Pause" }).click();
  const last = await page.locator("#count").innerText();
  await page.waitForTimeout(120);
  assert.equal(await page.locator("#count").innerText(), last);
  console.log("PASS offline file: top ten, updates, timings, row count, rate, pause");
} finally {
  await browser.close();
}
