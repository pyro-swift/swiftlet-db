import type { CollectionRecord, Key, Query, Range, Scalar } from "./types.js";

interface TransactionQueryOwner {
  assertUsable(): void;
  recordFailure(error: unknown): void;
}

// Retain the transaction guard through every query in a chain, including
// terminal shortcuts such as limit(0). The owner controls staged data and
// the lifetime of the batch.
export class TransactionQuery<T extends CollectionRecord<T>> implements Query<T> {
  readonly #transaction: TransactionQueryOwner;
  readonly #query: Query<T>;

  constructor(transaction: TransactionQueryOwner, query: Query<T>) {
    this.#transaction = transaction;
    this.#query = query;
  }

  where(conditions: Partial<T>): Query<T> {
    return this.#guard(
      () => new TransactionQuery(this.#transaction, this.#query.where(conditions)),
    );
  }

  range<K extends keyof T>(field: K, bounds: Range<Exclude<T[K], undefined>>): Query<T> {
    return this.#guard(
      () => new TransactionQuery(this.#transaction, this.#query.range(field, bounds)),
    );
  }

  orderBy(field: keyof T, direction: "asc" | "desc"): Query<T> {
    return this.#guard(
      () => new TransactionQuery(
        this.#transaction,
        this.#query.orderBy(field, direction),
      ),
    );
  }

  limit(n: number): Query<T> {
    return this.#guard(
      () => new TransactionQuery(this.#transaction, this.#query.limit(n)),
    );
  }

  after(value: Scalar | undefined, key: Key): Query<T> {
    return this.#guard(() => new TransactionQuery(this.#transaction, this.#query.after(value, key)));
  }

  exec(): T[] {
    return this.#guard(() => this.#query.exec());
  }

  count(): number {
    return this.#guard(() => this.#query.count());
  }

  exists(): boolean {
    return this.#guard(() => this.#query.exists());
  }

  subscribe(): () => void {
    return this.#guard(() => {
      throw new Error("Cannot subscribe to a query created inside db.batch");
    });
  }

  #guard<R>(fn: () => R): R {
    try {
      this.#transaction.assertUsable();
      return fn();
    } catch (error) {
      this.#transaction.recordFailure(error);
      throw error;
    }
  }
}
