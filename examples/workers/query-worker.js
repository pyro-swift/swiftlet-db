import { createDb } from "swiftlet-db";

const db = createDb();
const scores = db.createCollection("scores");
scores.where({}).orderBy("score", "desc").limit(5).subscribe(rows => postMessage({ rows }));

self.onmessage = ({ data }) => {
  try {
    db.batch(tx => {
      const table = tx.collection("scores");
      for (const row of data) table.insert(row);
    });
  } catch (error) {
    postMessage({ error: String(error) });
  }
};
