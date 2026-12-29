import assert from "node:assert/strict";
import test from "node:test";
import { createNativeMapAdapter } from "../../bench/compare/adapters/native-map.js";
import { createNativeMapSortedAdapter } from "../../bench/compare/adapters/native-map-sorted.js";
import type { TopEntry } from "../../bench/compare/shared.js";

for (const create of [createNativeMapAdapter, createNativeMapSortedAdapter]) {
  test(create().name + " copies input and snapshots and breaks ties by id", async () => {
    const adapter = create();
    const a = { id: "a", status: "pending" as const, amount: 2 };
    let top: readonly TopEntry[] = [];
    await adapter.setup([a, { ...a, id: "b" }, { ...a, id: "c", status: "done" }], rows => { top = rows; });
    assert.deepEqual(top.map(x => x.id), ["a", "b"]);
    a.amount = 999;
    Object.assign(top[0]!, { amount: 444 });
    await adapter.update("b", 3);
    assert.deepEqual(top, [{ id: "b", amount: 3 }, { id: "a", amount: 2 }]);
  });
}
