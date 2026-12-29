import type { RowMap } from "./internal.js";
import type { Row, Snapshot } from "./types.js";
import { copyRecord, duplicateKeyError, isPlainRecord, snapshotRecord } from "./validate.js";

const FORMAT = "swiftlet-db-snapshot";

export function writeSnapshot(collections: ReadonlyMap<string, RowMap>): Snapshot {
  return {
    format: FORMAT,
    formatVersion: 1,
    collections: Array.from(collections, ([name, rows]) => {
      const records = Array.from(rows.values(), copyRecord);
      // JSON converts -0 to 0. Note only its exceptional positions, not every value.
      const negativeZeros: [number, string][] = [];
      records.forEach((row, index) => {
        for (const field of Object.keys(row)) {
          if (Object.is(row[field], -0)) {
            row[field] = 0;
            negativeZeros.push([index, field]);
          }
        }
      });
      return negativeZeros.length ? { name, records, negativeZeros } : { name, records };
    }),
  };
}

function invalid(reason: string): never {
  throw new Error(`Invalid snapshot: ${reason}`);
}

function field(object: object, key: PropertyKey): unknown {
  const desc = Object.getOwnPropertyDescriptor(object, key);
  if (!desc?.enumerable || !("value" in desc)) invalid(`expected data field "${String(key)}"`);
  return desc.value;
}

function knownFields(object: object, names: string[]): void {
  for (const key of Reflect.ownKeys(object)) {
    if (typeof key !== "string" || !names.includes(key)) invalid(`unknown field "${String(key)}"`);
  }
}

// Only dense arrays of own data are portable. Never invoke a caller's iterator or getter.
function* list(value: unknown): Generator<unknown> {
  if (!Array.isArray(value) || Reflect.ownKeys(value).length !== value.length + 1) {
    invalid("expected a dense array");
  }
  for (let i = 0, n = value.length; i < n; i++) yield field(value, i);
}

export function readSnapshot(input: unknown): Map<string, RowMap> {
  if (!isPlainRecord(input) || field(input, "format") !== FORMAT) invalid("unknown format");
  const version = field(input, "formatVersion");
  if (version !== 1) {
    invalid(typeof version === "number" ? `unsupported formatVersion ${version}; expected 1` : "expected formatVersion 1");
  }
  knownFields(input, ["format", "formatVersion", "collections"]);
  const collections = new Map<string, RowMap>();
  for (const item of list(field(input, "collections"))) {
    if (!isPlainRecord(item)) invalid("expected a collection object");
    knownFields(item, ["name", "records", "negativeZeros"]);
    const name = field(item, "name");
    if (typeof name !== "string" || !name.length) invalid("expected a non-empty collection name");
    if (collections.has(name)) invalid(`duplicate collection "${name}"`);
    const records = Array.from(list(field(item, "records")), snapshotRecord);
    if (Object.hasOwn(item, "negativeZeros")) {
      for (const position of list(field(item, "negativeZeros"))) {
        const pair = Array.from(list(position));
        const [index, key] = pair;
        if (
          pair.length !== 2 || typeof index !== "number" || !Number.isSafeInteger(index) ||
          index < 0 || index >= records.length || typeof key !== "string"
        ) invalid("invalid -0 position");
        const row: Row = records[index]!;
        if (!Object.hasOwn(row, key) || !Object.is(row[key], 0)) invalid("invalid -0 field");
        row[key] = -0;
      }
    }
    const rows: RowMap = new Map();
    for (const record of records) {
      if (rows.has(record.id)) throw duplicateKeyError(name, record.id);
      rows.set(record.id, record);
    }
    collections.set(name, rows);
  }
  return collections;
}
