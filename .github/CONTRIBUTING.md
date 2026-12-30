# Contributing

From the repository root, use Node.js 20 or later and install the locked dependencies:

```sh
npm ci
npx playwright install chromium
npm test
```

## Commands

| Command | Purpose |
| --- | --- |
| `npm run build` | Emit core and offline ESM + declarations to `dist/` |
| `npm run check` | Strict TypeScript checks, including type-negative tests |
| `npm run test:unit` | `node:test` unit suite, including seeded scenarios |
| `npm run test:acceptance` | `node:test` acceptance suite (`tsx`) |
| `npm run test:browser` | `esbuild` + Playwright Chromium run |
| `npm run test:offline` | Build + Playwright Chromium offline suite |
| `npm run test:fault` | Seeded interruption, quota, and corruption scenarios only |
| `npm run test:upgrade` | Real v1 fixture migration, recovery, and downgrade checks |
| `npm run test:upgrade:chrome` | Same upgrade suite with Chrome Stable |
| `npm run test:chrome` | Offline suite with installed Chrome Stable (skips if missing) |
| `npm run test:chrome:required` | Same as `test:chrome`, fails if Chrome Stable is missing |
| `npm run test:seeds` | Differential seeds + order backfill in Node |
| `npm run test:pack` | `npm pack` + consumer checks, including packed offline suite |
| `npm test` | Build, check, and all five test suites |
| `npm run verify:release` | Packed-tarball license, exports, declarations, and size checks |
| `npm run test:rehearsal` | Real offline app: edit, kill, takeover, backup, and restore |
| `npm run bench:release` | Five-round Node and browser release benchmark |
| `npm run bench:top50` | Five-round incremental ordered top-50 benchmark |

## Reproduce failures

Run an individual Node test with `npx tsx --test test/unit/<file>.test.ts`.
The browser suite replays the same differential scenarios from `test/scenario/`.

```sh
SWIFTLETDB_SEEDS=1,2,3 npm run test:seeds
SWIFTLETDB_FAULT_SEED=1304 npm run test:fault
SWIFTLETDB_FAULT_SEED=kill-after-notify-before-resolve npm run test:fault
```

The offline suite runs 17 interruption, quota, corruption and capability scenarios. It records traces in `test-results/offline/fault-traces/` and retains failure profiles in `test-results/offline/fault-failures/`. The upgrade suite uses the [frozen v1 client and fixture](../test/fixtures/offline-v1/README.md).

## Repository layout

| Directory | Purpose |
| --- | --- |
| `src/` | Core and offline library |
| `test/` | Unit, acceptance, type, and shared differential scenarios |
| `scripts/` | Test runners, build and release tools |
| `docs/` | API, guides, architecture decisions, and assets |
| `bench/` | Benchmarks, results, and [measurement methods](../bench/README.md) |
| `demo/`, `examples/` | Leaderboard and integration examples |
| `rehearsal/` | [Packed offline app rehearsal](../rehearsal/README.md) |

## Release

Run `npm run release:check`. For changes to offline code, also run `npm run test:chrome:required` with Chrome Stable installed. `npm pack` builds a local tarball. The [tag-triggered publication workflow](workflows/release.yml) is disabled; publication is a maintainer decision.

See [support](../docs/SUPPORT.md), [migration and recovery](../docs/migration.md), and [changelog](../CHANGELOG.md).
