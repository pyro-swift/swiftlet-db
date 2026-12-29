# Library Comparison: Live Top-50 over 100,000 Rows

Generated 2026-12-29T07:58:50.738Z by `npm run bench:compare`.

Measured the published v1.2.1 core at [`8d4ac048`](https://github.com/pyro-swift/swiftlet-db/commit/8d4ac04858a3129908dcd7955f2c2e03b1cb07ea) using the comparison harness at [`277d7619`](https://github.com/pyro-swift/swiftlet-db/commit/277d7619b9fd6176dc233965030d08789a75aa61). These results describe that release only; subsequent development builds include additional APIs.

## Environment

| Field | Value |
| --- | --- |
| Node | v22.23.2 (V8 12.4.254.21-node.56) |
| OS / arch | darwin 25.5.0 / arm64 |
| CPU | Apple M5 Max |
| Dataset | 100,000 rows (50% `status: "pending"`, 1,000 duplicated amounts) |
| Query | `status = "pending"`, ordered by `amount desc`, `limit 50` |
| Rounds | 5 fresh OS processes per library (50 warmup + 200 timed updates each) |

## Summary (median of 5 rounds)

| Library | Version | Model | Update p50 | Update p99 | Cold start | Retained heap | Bundle (gzip) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| **swiftletDB** | 1.2.1 | sync in-memory | **0.010 ms** | 0.032 ms | 58.1 ms | 11.4 MiB | **7.5 KiB** |
| Plain `Map` + full sort | v22.23.2 | sync in-memory | 6.11 ms | 6.93 ms | 13.5 ms | 9.7 MiB | 0 KiB |
| Plain `Map` + sorted array | v22.23.2 | sync in-memory | 0.001 ms | 0.009 ms | 12.2 ms | 10.1 MiB | 0 KiB |
| TinyBase | 10.1.0 | sync in-memory | 6.57 ms | 19.6 ms | 254 ms | 34.6 MiB | 15.4 KiB |
| LokiJS | 1.5.12 | sync in-memory | 5.95 ms | 8.40 ms | 542 ms | 13.5 MiB | 20.3 KiB |
| RxDB (memory, async) | 17.6.0 | async doc DB | 0.031 ms | 6.65 ms | 156 ms | 75.6 MiB | 45.2 KiB |

## Adapter notes

- **swiftletDB**: built ESM entry (`dist/index.js`), bulk loaded in `db.batch`, subscribed via `where({ status: "pending" }).orderBy("amount", "desc").limit(50).subscribe()`.
- **Plain `Map` + sort**: copies rows on insert and delivery, stores them in a `Map` and runs `filter + sort + slice(0, 50)` on each update.
- **Map + sorted array**: copies rows on insert and delivery and maintains the sorted pending rows with binary search and array splices. The size column excludes application code for both Map adapters.
- **TinyBase**: `createStore()` loaded in `store.transaction()`, `createQueries(store)` with `where("status", "pending")`, subscribed via `addResultTableListener` reading `getResultSortedRowIds("top50", "amount", true, 0, 50)`.
- **LokiJS**: `addCollection` with `indices: ["id", "amount"]`, `clone: false`, `disableMeta: true`, plus persistent `DynamicView` (`applyFind` + `applySortCriteria([["amount", true], ["id", false]])`).
- **RxDB**: `getRxStorageMemory()` with compound index `["status", "amount", "id"]`, `bulkInsert` in 5,000-row chunks, subscribed via `collection.find(...).$` Observable. RxDB is asynchronous and includes JSON schema validation and replication primitives that swiftletDB does not offer.
- **Dexie** is omitted because it targets IndexedDB persistence rather than synchronous in-memory queries.

Each update changes a current top-50 row. Latency ends at subscriber delivery. Retained heap is the process heap increase after setup and forced GC, excluding the prebuilt input and reference model.

Every adapter runs in its own fresh Node process with `--expose-gc`. Outside the timed interval, delivered top-50 snapshots are verified against an independent reference model. Bundle sizes are measured with `esbuild --bundle --minify --format=esm --platform=browser --target=es2022` and `gzip -9`.

## Per-round results

### swiftletDB (1.2.1)

| Round | p50 | p99 | Cold start | Retained heap | Updates/s |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.010 ms | 0.030 ms | 58.0 ms | 11.4 MiB | 89852 |
| 2 | 0.010 ms | 0.056 ms | 58.0 ms | 11.4 MiB | 87387 |
| 3 | 0.010 ms | 0.044 ms | 60.4 ms | 11.4 MiB | 85076 |
| 4 | 0.010 ms | 0.031 ms | 59.1 ms | 11.4 MiB | 91914 |
| 5 | 0.010 ms | 0.032 ms | 58.1 ms | 11.4 MiB | 91049 |

### Plain `Map` + full sort (v22.23.2)

| Round | p50 | p99 | Cold start | Retained heap | Updates/s |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 6.09 ms | 6.93 ms | 13.4 ms | 9.7 MiB | 162 |
| 2 | 6.16 ms | 7.27 ms | 13.5 ms | 9.7 MiB | 161 |
| 3 | 6.15 ms | 6.91 ms | 13.5 ms | 9.7 MiB | 161 |
| 4 | 5.91 ms | 6.80 ms | 13.5 ms | 9.7 MiB | 168 |
| 5 | 6.11 ms | 8.56 ms | 13.7 ms | 9.7 MiB | 161 |

### Plain `Map` + sorted array (v22.23.2)

| Round | p50 | p99 | Cold start | Retained heap | Updates/s |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.001 ms | 0.010 ms | 12.4 ms | 10.1 MiB | 676448 |
| 2 | 0.001 ms | 0.008 ms | 12.1 ms | 10.1 MiB | 677971 |
| 3 | 0.001 ms | 0.010 ms | 12.4 ms | 10.1 MiB | 704320 |
| 4 | 0.001 ms | 0.009 ms | 12.2 ms | 10.1 MiB | 668722 |
| 5 | 0.001 ms | 0.009 ms | 12.2 ms | 10.1 MiB | 648811 |

### TinyBase (10.1.0)

| Round | p50 | p99 | Cold start | Retained heap | Updates/s |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 6.51 ms | 18.9 ms | 241 ms | 34.6 MiB | 146 |
| 2 | 6.61 ms | 20.1 ms | 254 ms | 34.6 MiB | 144 |
| 3 | 6.57 ms | 18.9 ms | 254 ms | 34.6 MiB | 146 |
| 4 | 6.57 ms | 19.6 ms | 245 ms | 34.6 MiB | 145 |
| 5 | 6.61 ms | 21.1 ms | 265 ms | 34.6 MiB | 144 |

### LokiJS (1.5.12)

| Round | p50 | p99 | Cold start | Retained heap | Updates/s |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 5.57 ms | 8.22 ms | 542 ms | 13.5 MiB | 175 |
| 2 | 5.95 ms | 8.83 ms | 529 ms | 13.5 MiB | 160 |
| 3 | 6.07 ms | 8.40 ms | 561 ms | 13.5 MiB | 161 |
| 4 | 6.38 ms | 8.20 ms | 518 ms | 13.5 MiB | 154 |
| 5 | 5.65 ms | 9.61 ms | 580 ms | 13.5 MiB | 168 |

### RxDB (memory, async) (17.6.0)

| Round | p50 | p99 | Cold start | Retained heap | Updates/s |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.031 ms | 5.89 ms | 157 ms | 75.8 MiB | 5602 |
| 2 | 0.031 ms | 6.65 ms | 156 ms | 75.6 MiB | 5617 |
| 3 | 0.031 ms | 6.50 ms | 157 ms | 75.6 MiB | 5599 |
| 4 | 0.032 ms | 6.93 ms | 153 ms | 75.7 MiB | 5547 |
| 5 | 0.037 ms | 7.04 ms | 153 ms | 75.6 MiB | 4782 |

## Reproduce

```sh
npm run bench:compare
```

Raw JSON: [bench/results/compare.json](results/compare.json).
