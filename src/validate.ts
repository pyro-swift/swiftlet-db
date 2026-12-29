import type { Key, Row, Scalar } from "./types.js";

const hasOwn = Object.prototype.hasOwnProperty;

export function isValidKey(value: unknown): value is Key {
  return (
    (typeof value === "string" && value.length > 0) ||
    (typeof value === "number" && Number.isSafeInteger(value))
  );
}

export function validateKey(
  value: unknown,
  label = "Key",
): asserts value is Key {
  if (!isValidKey(value)) {
    throw new Error(`${label} must be a non-empty string or a safe integer number`);
  }
}

export function duplicateKeyError(collection: string, id: Key): Error {
  const label = typeof id === "string" ? JSON.stringify(id) : String(id);
  return new Error(
    `Collection "${collection}" already has a record with key ${label}`,
  );
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isScalar(value: unknown): value is Scalar {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

function snapshotFlatProperties(
  record: unknown,
  label: "Record" | "Patch" | "Conditions" | "Bounds",
): Row {
  if (!isPlainRecord(record)) {
    throw new Error(`${label} must be a plain object with string keys`);
  }

  // Patches, conditions and bounds are transient: they never outlive the call
  // that validates them, so a null prototype keeps "__proto__" ordinary data
  // without needing a layout worth optimizing for.
  const snapshot: Row | undefined =
    label === "Record" ? undefined : Object.create(null);
  for (const name of Reflect.ownKeys(record)) {
    if (typeof name === "symbol") {
      throw new Error(`${label} must not contain symbol keys`);
    }
    if (label === "Patch" && name === "id") {
      throw new Error('Patch must not include an "id" property');
    }
    const descriptor = Object.getOwnPropertyDescriptor(record, name);
    if (!descriptor?.enumerable) {
      throw new Error(`${label} property "${name}" must be enumerable`);
    }
    if (!hasOwn.call(descriptor, "value")) {
      throw new Error(`${label} property "${name}" must not be an accessor`);
    }
    if (!isScalar(descriptor.value)) {
      throw new Error(
        `${label} property "${name}" must be a string, finite number, boolean, or null`,
      );
    }
    if (snapshot !== undefined) snapshot[name] = descriptor.value;
  }
  if (snapshot !== undefined) return snapshot;

  // Spread preserves the compact object layout and treats "__proto__" as data.
  // A Proxy can change its keys or values between validation and copying, so
  // check the owned clone before it enters the database.
  const row = { ...record } as Record<string, unknown>;
  if (Object.getOwnPropertySymbols(row).length !== 0) {
    throw new Error("Record must not contain symbol keys");
  }
  for (const name in row) {
    if (!hasOwn.call(row, name)) continue;
    if (!isScalar(row[name])) {
      throw new Error(
        `Record property "${name}" must be a string, finite number, boolean, or null`,
      );
    }
  }
  return row as Row;
}

export function snapshotRecord(record: unknown): Row & { id: Key } {
  const snapshot = snapshotFlatProperties(record, "Record");
  if (!hasOwn.call(snapshot, "id")) {
    throw new Error('Record must have an "id" property');
  }
  validateKey(snapshot.id, 'Record "id"');
  return snapshot as Row & { id: Key };
}

export function snapshotPatch(patch: unknown): Row {
  return snapshotFlatProperties(patch, "Patch");
}

export function snapshotConditions(conditions: unknown): Row {
  return snapshotFlatProperties(conditions, "Conditions");
}

export function snapshotBounds(bounds: unknown): Row {
  const snapshot = snapshotFlatProperties(bounds, "Bounds");
  let count = 0;
  for (const name of Object.keys(snapshot)) {
    if (name !== "gt" && name !== "gte" && name !== "lt" && name !== "lte") {
      throw new Error(
        `Bounds property "${name}" is not one of "gt", "gte", "lt", or "lte"`,
      );
    }
    count += 1;
  }
  if (count === 0) {
    throw new Error("Bounds must include at least one of gt, gte, lt, or lte");
  }
  if (hasOwn.call(snapshot, "gt") && hasOwn.call(snapshot, "gte")) {
    throw new Error('Bounds must not include both "gt" and "gte"');
  }
  if (hasOwn.call(snapshot, "lt") && hasOwn.call(snapshot, "lte")) {
    throw new Error('Bounds must not include both "lt" and "lte"');
  }
  return snapshot;
}

export function copyRecord(record: Row): Row {
  return { ...record };
}
