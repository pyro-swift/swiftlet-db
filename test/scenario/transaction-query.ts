import type { MemoryDatabase, Query } from "../../src/index.js";
import type { OfflineDatabase } from "../../src/offline/index.js";

interface RecordValue {
  readonly id: string;
  n: number;
  kind: string;
}

/** Run the same lifecycle contract against a fresh memory or offline database. */
export async function runTransactionQueryContract(db: MemoryDatabase | OfflineDatabase): Promise<number> {
  let checks = 0;
  function equal(actual: unknown, expected: unknown, label: string): void {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
    checks += 1;
  }
  function throws(operation: () => unknown, expected: RegExp): Error {
    try {
      operation();
    } catch (error) {
      if (!(error instanceof Error) || !expected.test(error.message)) {
        throw new Error(`Expected ${expected}, got ${String(error)}`);
      }
      checks += 1;
      return error;
    }
    throw new Error(`Expected ${expected}, but operation succeeded`);
  }
  function everyMethod(query: Query<RecordValue>): readonly (() => unknown)[] {
    return [
      () => query.where({}),
      () => query.range("n", { gte: 1 }),
      () => query.orderBy("n", "asc"),
      () => query.limit(0),
      () => query.after(2, "b"),
      () => query.exec(),
      () => query.count(),
      () => query.exists(),
      () => query.subscribe(() => {}),
    ];
  }
  const committed = db.collection<RecordValue>("rows");
  const expired: Query<RecordValue>[] = [];
  await db.batch((tx) => {
    const rows = tx.collection<RecordValue>("rows");
    const conditions = { kind: "a" };
    const query = rows.where(conditions);
    conditions.kind = "not-matching";
    rows.insert({ id: "b", n: 2, kind: "a" });
    rows.insert({ id: "a", n: 2, kind: "a" });
    rows.insert({ id: "c", n: 3, kind: "a" });
    const page = query.where({}).range("n", { gte: 2 }).orderBy("n", "asc").after(2, "a");
    const zero = page.limit(0);
    expired.push(page, zero);
    equal(page.exec().map((row) => row.id), ["b", "c"], "staged ordered cursor");
    equal(page.count(), 2, "staged count");
    equal(page.exists(), true, "staged exists");
    equal([zero.exec(), zero.count(), zero.exists()], [[], 0, false], "active zero limit");
    equal(committed.where({}).count(), 0, "outside reads remain committed");
  });
  equal(db.version, 1, "published version");
  equal(committed.where({}).count(), 3, "published rows");
  for (const query of expired) {
    for (const operation of everyMethod(query)) throws(operation, /no longer active/);
  }

  const failures = [
    { operation: (rows: { where: (conditions: Partial<RecordValue>) => Query<RecordValue> }) =>
      rows.where(null as unknown as Partial<RecordValue>), message: /conditions/i },
    { operation: (_rows: unknown, query: Query<RecordValue>) => query.after(2, "a"), message: /requires orderBy/ },
    { operation: (_rows: unknown, query: Query<RecordValue>) => query.limit(-1), message: /non-negative safe integer/ },
    { operation: (_rows: unknown, query: Query<RecordValue>) => query.subscribe(() => {}), message: /Cannot subscribe/ },
  ];
  for (const failure of failures) {
    const before = db.version;
    let first: Error | undefined;
    const failedQueries: Query<RecordValue>[] = [];
    try {
      await db.batch((tx) => {
        const rows = tx.collection<RecordValue>("rows");
        rows.insert({ id: "not-published", n: 0, kind: "a" });
        const query = rows.where({}), zero = query.limit(0);
        failedQueries.push(zero);
        first = throws(() => failure.operation(rows, query), failure.message);
        for (const operation of everyMethod(zero)) throws(operation, /has failed/);
      });
      throw new Error("Batch unexpectedly committed");
    } catch (error) {
      if (error !== first || first === undefined) throw error;
      checks += 1;
    }
    for (const query of failedQueries) {
      for (const operation of everyMethod(query)) throws(operation, /no longer active/);
    }
    equal(db.version, before, "rollback does not advance version");
    equal(committed.get("not-published"), undefined, "rollback does not publish staged rows");
  }
  return checks;
}
