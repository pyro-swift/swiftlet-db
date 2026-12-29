import { test } from "node:test";
import assert from "node:assert/strict";
import { createDb, type Key, type Scalar } from "../../src/index.js";
import { DatabaseImpl } from "../../src/database.js";
import { QueryImpl } from "../../src/query.js";
import { setRangeIndexEnabled } from "../../src/range-index.js";
import { SubscriptionStore } from "../../src/subscription.js";

interface Order {
  readonly id: string;
  readonly status: string;
  readonly amount?: number;
}

function newOrders() {
  const db = createDb();
  const orders = db.createCollection<Order>("orders");
  return { db, orders };
}

test("inspect reports collections and equality indexes as plain data", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "a", status: "open", amount: 1 });
  orders.insert({ id: "b", status: "paid", amount: 2 });
  orders.createIndex(["status"]);

  const inspection = db.inspect();
  assert.deepEqual(inspection.collections, [{ name: "orders", rows: 2 }]);
  assert.deepEqual(inspection.equalityIndexes, [
    { collection: "orders", fields: ["status"] },
  ]);
  assert.deepEqual(inspection.rangeIndexes, []);
  assert.deepEqual(inspection.subscriptions, []);
  assert.deepEqual(structuredClone(inspection), inspection);
});

test("inspect reports range index state without building it", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "a", status: "open", amount: 1 });
  orders.insert({ id: "b", status: "open", amount: 2 });
  const impl = db as DatabaseImpl;
  // Materializes the lazy index without a read that would build it.
  impl.rangeAccess("orders").index("amount");

  assert.deepEqual(db.inspect().rangeIndexes, [
    { collection: "orders", field: "amount", built: false, entries: 0 },
  ]);

  orders.range("amount", { gte: 0 }).orderBy("amount", "asc").exec();
  assert.deepEqual(db.inspect().rangeIndexes, [
    { collection: "orders", field: "amount", built: true, entries: 2 },
  ]);
});

test("inspect reports an incremental top-K subscription", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "a", status: "open", amount: 5 });
  orders.insert({ id: "b", status: "open", amount: 4 });
  const stop = orders
    .where({ status: "open" })
    .orderBy("amount", "asc")
    .limit(2)
    .subscribe(() => {});

  assert.deepEqual(db.inspect().subscriptions, [
    {
      collection: "orders",
      mode: "incremental",
      reason: null,
      orderBy: { field: "amount", direction: "asc" },
      limit: 2,
    },
  ]);

  stop();
  assert.deepEqual(db.inspect().subscriptions, []);
});

test("reports full mode when a row lacks the sort field at subscribe time", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "a", status: "open", amount: 5 });
  orders.insert({ id: "b", status: "open" });
  const stop = orders.where({}).orderBy("amount", "asc").limit(2).subscribe(() => {});

  const subscription = db.inspect().subscriptions[0]!;
  assert.equal(subscription.mode, "full");
  assert.equal(subscription.reason, "missing sort field");
  stop();
});

test("reports full mode after a write introduces a missing sort field", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "a", status: "open", amount: 5 });
  orders.insert({ id: "b", status: "open", amount: 4 });
  const stop = orders.where({}).orderBy("amount", "asc").limit(2).subscribe(() => {});

  assert.equal(db.inspect().subscriptions[0]!.mode, "incremental");
  orders.insert({ id: "missing", status: "open" });

  const subscription = db.inspect().subscriptions[0]!;
  assert.equal(subscription.mode, "full");
  assert.equal(subscription.reason, "missing sort field");
  orders.delete("missing");
  assert.equal(db.inspect().subscriptions[0]!.reason, "missing sort field");
  stop();
});

test("reports a reason for each unsupported subscription shape", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "a", status: "open", amount: 1 });
  const stops = [
    orders.where({}).subscribe(() => {}),
    orders.where({}).orderBy("amount", "asc").subscribe(() => {}),
    orders.where({}).orderBy("amount", "asc").limit(0).subscribe(() => {}),
  ];

  const subscriptions = db.inspect().subscriptions;
  assert.deepEqual(
    subscriptions.map((subscription) => subscription.reason),
    ["no orderBy", "no positive limit", "no positive limit"],
  );
  assert.ok(subscriptions.every((subscription) => subscription.mode === "full"));
  assert.equal(subscriptions[0]!.orderBy, null);
  assert.deepEqual(subscriptions[1]!.orderBy, { field: "amount", direction: "asc" });
  assert.equal(subscriptions[1]!.limit, null);
  assert.equal(subscriptions[2]!.limit, 0);

  for (const stop of stops) stop();
});

test("reports full mode while the range index is disabled", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "a", status: "open", amount: 1 });
  setRangeIndexEnabled(false);
  try {
    const stop = orders.where({}).orderBy("amount", "asc").limit(1).subscribe(() => {});
    const subscription = db.inspect().subscriptions[0]!;
    assert.equal(subscription.mode, "full");
    assert.equal(subscription.reason, "range index disabled");
    stop();
  } finally {
    setRangeIndexEnabled(true);
  }
});

test("reports when a query has no index access", () => {
  const rows = new Map<Key, Record<string, Scalar>>([
    ["a", { id: "a", status: "open", amount: 1 }],
  ]);
  const store = new SubscriptionStore();
  const host = {
    supportsIncrementalTopK: true,
    subscribe: store.subscribe.bind(store),
  };
  const query = new QueryImpl<Order>(
    () => rows,
    host,
    [],
    { field: "amount", direction: "asc" },
    1,
    [],
    undefined,
  );
  const stop = query.subscribe(() => {});

  assert.deepEqual(store.inspect(), [
    {
      collection: null,
      mode: "full",
      reason: "no index access",
      orderBy: { field: "amount", direction: "asc" },
      limit: 1,
    },
  ]);
  stop();
});

test("inspect does not affect subscription delivery", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "a", status: "open", amount: 1 });
  const deliveries: string[][] = [];
  const stop = orders
    .where({})
    .orderBy("amount", "asc")
    .limit(1)
    .subscribe((rows) => deliveries.push(rows.map((row) => row.id)));

  assert.deepEqual(db.inspect().collections, [{ name: "orders", rows: 1 }]);
  orders.insert({ id: "b", status: "open", amount: 0 });
  assert.deepEqual(deliveries.at(-1), ["b"]);
  stop();
});

test("inspection excludes filter values, cursor keys and rows; reports are detached", () => {
  const { db, orders } = newOrders();
  orders.insert({ id: "secret-row", status: "secret-filter", amount: 7 });
  orders.createIndex(["status"]);
  const stop = orders.where({ status: "secret-filter" }).orderBy("amount", "asc")
    .after(1, "secret-cursor").limit(2).subscribe(() => {});
  const report = db.inspect();
  assert.equal(report.subscriptions[0]!.reason, "cursor query");
  assert.doesNotMatch(JSON.stringify(report), /secret-/);
  // Reports are readonly in TypeScript and detached even for a plain JS caller.
  Reflect.set(report.subscriptions[0]!.orderBy!, "field", "mutated");
  Reflect.set(report.equalityIndexes[0]!.fields, 0, "mutated");
  const fresh = db.inspect();
  assert.equal(fresh.subscriptions[0]!.orderBy!.field, "amount");
  assert.deepEqual(fresh.equalityIndexes[0]!.fields, ["status"]);
  stop();
});

test("temporarily disabling an active plan does not report a permanent fallback", () => {
  const { db, orders } = newOrders();
  const stop = orders.where({}).orderBy("amount", "asc").limit(1).subscribe(() => {});
  try {
    setRangeIndexEnabled(false);
    assert.equal(db.inspect().subscriptions[0]!.reason, "range index disabled");
  } finally {
    setRangeIndexEnabled(true);
  }
  assert.equal(db.inspect().subscriptions[0]!.mode, "incremental");
  stop();
});
