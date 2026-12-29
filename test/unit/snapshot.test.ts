import assert from "node:assert/strict";
import { test } from "node:test";
import { createDb, restoreSnapshot, type Key } from "../../src/index.js";

type Record = { id: Key; score: number };

test("a JSON snapshot restores detached records, key types, order and empty collections", () => {
  const source = createDb();
  const rows = source.createCollection<Record>("rows");
  rows.insert({ id: 1, score: 2 });
  rows.insert({ id: "1", score: -0 });
  source.createCollection("__proto__");
  const snapshot = source.snapshot();
  rows.update("1", { score: 99 });
  const restored = restoreSnapshot(JSON.parse(JSON.stringify(snapshot)));
  const copy = restored.collection<Record>("rows");
  assert.deepEqual(copy.where({}).exec(), [{ id: 1, score: 2 }, { id: "1", score: -0 }]);
  assert.deepEqual(copy.where({}).orderBy("score", "asc").exec().map(row => row.id), ["1", 1]);
  assert.equal(restored.collection("__proto__").where({}).count(), 0);
  assert.throws(() => restored.collection("missing"), /does not exist|Unknown collection/);
  assert.equal(restored.version, 0);
  let notifications = 0;
  restored.onCommit(() => notifications++);
  copy.update(1, { score: 8 });
  assert.equal(notifications, 1);
  assert.equal(rows.get(1)?.score, 2);
});

test("a snapshot crosses a MessagePort without a persistence adapter", async () => {
  const { MessageChannel } = await import("node:worker_threads");
  const { once } = await import("node:events");
  const db = createDb();
  const rows = db.createCollection<Record>("__proto__");
  rows.insert({ id: -0, score: -0 });
  const { port1, port2 } = new MessageChannel();
  try {
    const received = once(port2, "message");
    port1.postMessage(db.snapshot());
    const [wire] = await received;
    const restored = restoreSnapshot(wire);
    assert.deepEqual(restored.collection<Record>("__proto__").get(0), { id: -0, score: -0 });
  } finally {
    port1.close();
    port2.close();
  }
});

test("failed imports never publish a target or change live data", () => {
  const db = createDb();
  const live = db.createCollection<Record>("first");
  live.insert({ id: 1, score: 8 });
  let notices = 0;
  db.onCommit(() => notices++);
  const original = db.snapshot();
  const later = { name: "later", records: [{ id: 2 }] };
  const add = (entry: unknown) => ({ ...original, collections: [...original.collections, entry] });
  const sparse = new Array(2);
  sparse[1] = { id: 2 };
  let getterCalls = 0;
  const accessor = { get id() { getterCalls++; return 2; } };
  const badArray = Object.defineProperty([{}], 0, { get() { getterCalls++; return {}; } });
  for (const [input, message] of [
    [{ ...original, formatVersion: 2, extra: true }, /unsupported formatVersion/],
    [{ ...original, future: true }, /unknown field/],
    [{ ...original, [Symbol()]: true }, /unknown field/],
    [add({ ...later, extra: false }), /unknown field/],
    [add({ ...later, name: "first" }), /duplicate collection/],
    [add({ ...later, records: [{ id: 1 }, { id: 1 }] }), /already has a record/],
    [add({ ...later, records: [{ id: true }] }), /non-empty string or a safe integer/],
    [add({ ...later, records: [{ id: 1, nested: [] }] }), /scalar|string, finite number/],
    [add({ ...later, records: [accessor] }), /accessor/],
    [add({ ...later, get records() { getterCalls++; return []; } }), /expected data field/],
    [add({ ...later, records: badArray }), /expected data field/],
    [add({ ...later, records: sparse }), /dense array/],
    [add({ ...later, negativeZeros: [[0, "id"]] }), /invalid -0 field/],
    [add({ ...later, records: [{id: 0}], negativeZeros: [[0,"id"], [0,"id"]] }), /invalid -0 field/],
  ] as const) {
    assert.throws(() => restoreSnapshot(input), message);
  }
  assert.equal(notices, 0);
  assert.equal(db.version, 1);
  assert.equal(getterCalls, 0);
  assert.deepEqual(db.snapshot(), original);
});

test("export sees committed state and restore does not retain the input", () => {
  const db = createDb();
  db.createCollection<{ id: string; v: number }>("items").insert({ id: "a", v: 1 });
  db.batch(tx => {
    tx.collection<{ id: string; v: number }>("items").update("a", { v: 2 });
    assert.equal(db.snapshot().collections[0].records[0].v, 1);
  });
  const snapshot = db.snapshot();
  const restored = restoreSnapshot(snapshot);
  snapshot.collections[0].records[0].v = 99;
  assert.equal(restored.collection<{ id: string; v: number }>("items").get("a")?.v, 2);
});
