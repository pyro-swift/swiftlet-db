<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg" />
  <img alt="swiftletDB" src="docs/assets/logo-light.svg" width="210" height="44" />
</picture>

An in-memory database for JavaScript.

Zero dependencies. Live queries, atomic batches, optional IndexedDB persistence.

[Download the live leaderboard](https://github.com/pyro-swift/swiftlet-db/raw/refs/heads/main/demo/leaderboard.html) (open the HTML file in your browser).

[API](docs/api.md) | [Offline](docs/offline.md) | [Benchmarks](bench/COMPARE.md) | [MIT](LICENSE)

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

In release v1.2.1 (not the current development branch), updating a current top-50 row out of 100,000 took 0.010 ms p50 and 0.032 ms p99. Retained heap: 11.4 MiB. Core gzip: 7,654 bytes. [v1.2.1 results, Node 22 on Apple M5 Max](bench/COMPARE.md). A hand-written sorted Map was faster on this workload.

## Need persistence?

Use [`swiftlet-db/offline`](docs/offline.md) for IndexedDB, single-writer access and checksummed backups.

The core works in Node.js 20+ and in browsers. See the [worker and Office task-pane recipes](docs/recipes.md) for host limits. The offline entry supports tested desktop Chromium windows only.

[React](docs/react.md) | [Migration](MIGRATION.md) | [Changelog](CHANGELOG.md) | [Contributing](CONTRIBUTING.md)

Based on [the upstream project](https://github.com/ee-/bananaDB).
