import { test } from "node:test";
import assert from "node:assert/strict";
import { createDb } from "../../src/index.js";

interface Item {
  readonly id: number;
  quantity: number;
  rank?: number;
}

for (const mode of ["full", "incremental", "fallback"] as const) {
  test(`${mode}: listener mutation cannot change published rows or later listeners`, () => {
    const db = createDb();
    const items = db.createCollection<Item>("items");
    const unrelated = db.createCollection<{ readonly id: number }>("unrelated");
    const input = { id: 1, quantity: 0, rank: 2 };
    items.insert(input);
    input.quantity = 999;
    items.insert({ id: 2, quantity: 0, rank: 3 });

    const query = mode === "full"
      ? items.where({})
      : items.where({}).orderBy("rank", "desc").limit(10);

    const observed: Array<[number, number, number, number]> = [];
    const snapshots: Item[][] = [];
    const first = query.subscribe((rows) => {
      const row = rows.find((item) => item.id === 1)!;
      const quantity = row.quantity;
      row.quantity = 999;
      rows.length = 0;
      if (quantity === 1) items.update(1, { quantity: 2 });
    });
    const second = query.subscribe((rows) => {
      snapshots.push(rows);
      observed.push([
        rows.find((item) => item.id === 1)!.quantity,
        items.get(1)!.quantity,
        query.exec().find((item) => item.id === 1)!.quantity,
        db.version,
      ]);
    });

    if (mode === "fallback") items.insert({ id: 3, quantity: 0 });
    const before = db.version;
    unrelated.insert({ id: 1 });
    assert.equal(observed.at(-1)![3], before);
    items.update(1, { quantity: 1 });
    assert.deepEqual(observed.slice(-2), [[1, 1, 1, before + 2], [2, 2, 2, before + 3]]);

    const previous = snapshots.at(-2)!;
    const current = snapshots.at(-1)!;
    const previousRow = previous.find((item) => item.id === 1)!;
    const currentRow = current.find((item) => item.id === 1)!;
    assert.notEqual(previousRow, currentRow);
    assert.equal(previousRow.quantity, 1);
    previousRow.quantity = 888;
    assert.equal(currentRow.quantity, 2);
    currentRow.quantity = 777;

    const direct = query.exec();
    const directRow = direct.find((item) => item.id === 1)!;
    directRow.quantity = 666;
    direct.length = 0;
    assert.equal(items.get(1)!.quantity, 2);
    assert.equal(query.exec().find((item) => item.id === 1)!.quantity, 2);

    const count = observed.length;
    unrelated.insert({ id: 2 });
    assert.equal(observed.length, count);

    first();
    second();
    items.update(1, { quantity: 3 });
    assert.equal(observed.length, count);
  });
}
