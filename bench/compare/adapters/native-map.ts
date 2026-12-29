import { compareEntries, LIMIT, type BenchRow, type CompareAdapter, type TopEntry } from "../shared.js";

export function createNativeMapAdapter(): CompareAdapter {
  const map = new Map<string, BenchRow>();
  let deliver: ((top: readonly TopEntry[]) => void) | undefined;

  // Copies on write and on delivery, like the other stores here.
  function computeTop(): TopEntry[] {
    const pending: BenchRow[] = [];
    for (const row of map.values()) {
      if (row.status === "pending") {
        pending.push(row);
      }
    }
    pending.sort(compareEntries);
    return pending.slice(0, LIMIT).map(({ id, amount }) => ({ id, amount }));
  }

  return {
    name: "native-map",
    label: "Plain `Map` + full sort",
    model: "sync in-memory",
    version: process.version,
    setup(rows, onDelivery) {
      deliver = onDelivery;
      for (const row of rows) {
        map.set(row.id, { ...row });
      }
      deliver(computeTop());
    },
    update(id, amount) {
      const prev = map.get(id);
      if (prev === undefined) throw new Error(`Map update missed ${id}`);
      map.set(id, { ...prev, amount });
      deliver!(computeTop());
    },
  };
}
