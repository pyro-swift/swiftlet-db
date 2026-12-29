import { createDb } from "swiftlet-db";

const key = "scores-v1";
let cached;
let tail = Promise.resolve();

async function scores() {
  if (cached) return cached;
  const stored = await chrome.storage.local.get(key);
  const db = createDb();
  const table = db.createCollection("scores");
  db.batch(tx => {
    for (const row of stored[key] ?? []) tx.collection("scores").insert(row);
  });
  cached = table;
  return table;
}

async function handle(type) {
  const table = await scores();
  if (type === "add") {
    table.insert({ id: crypto.randomUUID(), score: Math.floor(Math.random() * 100) });
    // Acknowledge only after storage accepts the complete small collection.
    try {
      await chrome.storage.local.set({ [key]: table.where({}).orderBy("id", "asc").exec() });
    } catch (error) {
      cached = undefined; // Discard the unsaved mutation. Reload on the next message.
      throw error;
    }
  }
  return table.where({}).orderBy("score", "desc").limit(5).exec();
}

chrome.runtime.onMessage.addListener((type, sender, reply) => {
  if (sender.id !== chrome.runtime.id || (type !== "add" && type !== "top")) return;
  const result = tail.then(() => handle(type));
  tail = result.catch(() => {});
  result.then(rows => reply({ rows }), error => reply({ error: String(error) }));
  return true;
});
