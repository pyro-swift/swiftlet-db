import { createDb } from "swiftlet-db";

const el = id => document.getElementById(id);
el("version").textContent = VERSION;
let db, players, board, stopQuery, timer, count;
let seed = 12345;
function next() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed; }

function render() {
  const fragment = document.createDocumentFragment();
  for (const [i, player] of board.entries()) {
    const row = document.createElement("tr");
    for (const value of [i + 1, player.id, player.score.toLocaleString("en-US")]) {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.append(cell);
    }
    fragment.append(row);
  }
  el("board").replaceChildren(fragment);
}
function pause() {
  clearInterval(timer);
  timer = undefined;
  el("stream").textContent = "Start stream";
}
function reset() {
  pause();
  stopQuery?.();
  seed = 12345;
  count = 0;
  db = createDb();
  players = db.createCollection("players");
  const size = Number(el("rows").value);
  db.batch(tx => {
    const t = tx.collection("players");
    for (let id = 1; id <= size; id++) t.insert({ id, score: next() % 100000 });
  });
  stopQuery = players.where({}).orderBy("score", "desc").limit(10)
    .subscribe(rows => { board = rows; });
  el("timing").textContent = "No samples yet";
  el("count").textContent = "0";
  render();
}
function tick() {
  // Alternate promoting a random challenger and changing an incumbent.
  const id = count % 2 ? board[next() % board.length].id : 1 + next() % Number(el("rows").value);
  const score = board[0].score + 1 + next() % 10;
  const start = performance.now();
  players.update(id, { score });
  const elapsed = performance.now() - start;
  el("timing").textContent = elapsed < 0.01 ? "<0.01 ms" : elapsed.toFixed(2) + " ms";
  el("count").textContent = (++count).toLocaleString("en-US");
  render();
}
function start() {
  clearInterval(timer);
  timer = setInterval(tick, 1000 / Number(el("rate").value));
  el("stream").textContent = "Pause";
}
el("step").onclick = tick;
el("stream").onclick = () => timer === undefined ? start() : pause();
el("rows").onchange = reset;
el("rate").onchange = () => { if (timer !== undefined) start(); };
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
reset();
