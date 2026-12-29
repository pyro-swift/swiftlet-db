import { readSnapshot } from "./snapshot.js";
import { DatabaseImpl } from "./database.js";
import type { Database } from "./types.js";

export type {
  Collection,
  CollectionDelta,
  CommitEvent,
  Database,
  DatabaseInspection,
  SubscriptionInspection,
  Key,
  Query,
  Range,
  Scalar,
  Snapshot,
  Transaction,
  TransactionCollection,
} from "./types.js";

export function createDb(): Database {
  return new DatabaseImpl();
}

/** Restore into a new database; never writes to a live instance or to storage. */
export function restoreSnapshot(input: unknown): Database {
  return new DatabaseImpl(readSnapshot(input));
}
