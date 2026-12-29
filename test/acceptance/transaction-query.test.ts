import assert from "node:assert/strict";
import { test } from "node:test";
import { createDb } from "../../src/index.js";
import { runTransactionQueryContract } from "../scenario/transaction-query.js";

test("transaction query lifecycle contract in memory", async () => {
  const db = createDb();
  db.createCollection("rows");
  assert.equal(await runTransactionQueryContract(db), 113);
});
