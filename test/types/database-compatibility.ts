import {
  createDb,
  restoreSnapshot,
  type Collection,
  type CommitEvent,
  type Database,
  type DatabaseInspection,
  type Key,
  type MemoryDatabase,
  type Scalar,
  type Snapshot,
  type Transaction,
} from "../../src/index.js";

// The required structural surface published in swiftlet-db@1.2.1.
type LegacyRecord<T> = { readonly id: Key } & {
  [Field in keyof T]: Field extends symbol ? never : Scalar;
};

interface LegacyDatabase {
  createCollection<T extends LegacyRecord<T>>(name: string): Collection<T>;
  readonly version: number;
  batch<R>(fn: (tx: Transaction) => R): R;
  onCommit(listener: (commit: CommitEvent) => void): () => void;
}

declare const legacyAdapter: LegacyDatabase;
const compatible: Database = legacyAdapter;
const fresh: MemoryDatabase = createDb();
const snapshot: Snapshot = fresh.snapshot();
const inspection: DatabaseInspection = fresh.inspect();
const restored = restoreSnapshot(snapshot);
restored.collection<{ id: number }>("records");
const existing: Database = restored;

void [compatible, inspection, existing];
