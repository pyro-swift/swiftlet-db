<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/pyro-swift/swiftlet-db/main/docs/assets/logo-dark.svg" />
  <img alt="swiftletDB" src="https://raw.githubusercontent.com/pyro-swift/swiftlet-db/main/docs/assets/logo-light.svg" width="210" height="44" />
</picture>

A small in-memory database for JavaScript.

Zero dependencies. Live queries, atomic batches, optional IndexedDB persistence.

[Try the live leaderboard](https://github.com/pyro-swift/swiftlet-db/raw/refs/heads/main/demo/leaderboard.html) (download and open in your browser).

[API](https://github.com/pyro-swift/swiftlet-db/blob/main/docs/api.md) | [Offline](https://github.com/pyro-swift/swiftlet-db/blob/main/docs/offline.md) | [Benchmarks](https://github.com/pyro-swift/swiftlet-db/blob/main/bench/COMPARE.md) | [React](https://github.com/pyro-swift/swiftlet-db/blob/main/docs/react.md)

## Get started

```sh
npm install swiftlet-db
```

```ts
import { createDb } from "swiftlet-db";

const db = createDb();
const players = db.createCollection<{ id: string; score: number }>("players");

players.where({}).orderBy("score", "desc").limit(3).subscribe(console.log);
players.insert({ id: "ada", score: 120 });
players.insert({ id: "grace", score: 150 });
players.update("ada", { score: 300 });
```

## Performance

With v1.2.1, updating a current top-50 row in a dataset of 100,000 rows took 0.010 ms p50 and 0.032 ms p99. Retained heap: 11.4 MiB. Core gzip: 7,654 bytes. [Full results and methodology](https://github.com/pyro-swift/swiftlet-db/blob/main/bench/COMPARE.md) (Node 22, Apple M5 Max).

## Where it runs

The core works in Node.js 20+ and browsers. Use [swiftlet-db/offline](https://github.com/pyro-swift/swiftlet-db/blob/main/docs/offline.md) for IndexedDB in supported desktop Chromium windows, with single-writer access and checksummed backups. See [worker and Office task-pane recipes](https://github.com/pyro-swift/swiftlet-db/blob/main/docs/recipes.md) for other environments.

[Migration](docs/migration.md) | [Changelog](CHANGELOG.md) | [Contributing](https://github.com/pyro-swift/swiftlet-db/blob/main/.github/CONTRIBUTING.md) | [MIT](LICENSE)
