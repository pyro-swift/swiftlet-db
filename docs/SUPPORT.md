# Support and recovery

## Supported environments

| Mode | Environment |
| --- | --- |
| In-memory core | Node.js 20+ and browsers |
| Offline | Desktop Chromium windows in a secure context (HTTPS or loopback) |

CI is configured for Node 20/22 and bundled Playwright Chromium. The offline release rehearsal ran on Chrome Stable 158.0.8127.108, macOS 26.5.2, Apple M5 Max, on 2026-12-04. See the [benchmark reference](https://github.com/pyro-swift/swiftlet-db/blob/main/bench/REFERENCE.md) and [rehearsal](https://github.com/pyro-swift/swiftlet-db/tree/main/rehearsal).

Offline mode requires IndexedDB, Web Locks, persistent storage permission, strict IndexedDB durability, and Web Crypto. Firefox, Safari, WebKit, mobile browsers, worker contexts, and Node.js are outside the offline support matrix. See [worker and Office recipes](https://github.com/pyro-swift/swiftlet-db/blob/main/docs/recipes.md).

## Keeping data safe

- Offline mode supports one writer per database. Other documents receive `busy` until the owner closes. There is no server sync or multi-device replication.
- Acknowledged commits on the tested matrix survive page unload and browser-process exit. Strict IndexedDB durability does not guarantee recovery after power loss or hardware failure. Keep exports outside the site for storage eviction, device loss, or machine failure.
- Backups are complete snapshots. SHA-256 checksums detect modified content; they do not authenticate the author. Records and backups are not encrypted.
- Restore requires an unused name and space for a second copy. A hard kill can leave an empty destination; verify it is empty before removing it with browser IndexedDB tooling and retrying that name.
- Current databases and backups use format v2. The [migration guide](migration.md) covers the v1 upgrade, recovery copies, interruption, and downgrade refusal.

## Error handling guide

Offline errors extend `OfflineError` and expose a stable `code`. In-memory
operations throw ordinary `TypeError`, `RangeError`, or `Error` values during
validation, before any mutation. Application code should branch on `code` for
offline failures and show a message that matches the actual state.

| Code | Meaning | Recommended handling |
| --- | --- | --- |
| `capability` | The context lacks IndexedDB, Web Locks, the Persistent Storage API, strict durability, or Web Crypto for checksums. | Do not enable offline mode. Use the in-memory database or ask the user to use a supported desktop Chromium in a secure context. |
| `permission` | Persistent storage was denied, or a storage operation was not permitted. No database was created or changed. | Do not claim the data is protected. Explain the browser requirement and offer in-memory operation; retry only after the user changes the browser/profile state. |
| `busy` | Another document holds the database-level writer lock. | Keep the current tab read-only or waiting. Show the busy state and retry after the owner closes. Never force a takeover. |
| `not_found` | `openOfflineDb` found no database or no metadata under that name. | Do not create it automatically if the user expected existing data. Offer restore from a backup or an explicit create. |
| `already_exists` | `createOfflineDb` or `restoreBackup` found an existing database under the destination name. | Open the existing database instead, or choose a new name. Never overwrite. |
| `format_too_new` | The database schema or backup version is newer than this client supports. | Update the application. Do not write, overwrite, or recreate. Keep the data for a newer client. |
| `corruption` | Metadata, record structure, ordering, counters, or a backup checksum failed validation. | Keep the source, avoid automatic repair, and restore the last verified backup. |
| `quota` | The browser refused storage because the quota was exhausted. The failed batch changed nothing. | Free space, export a backup, or reduce the data. Retry the batch after space is available. |
| `conflict` | A commit observed a database version/identity change and was refused. | Reopen the database, re-read the committed state, and reapply the intended change. Do not assume the batch committed. |
| Unknown error | An unexpected browser, IndexedDB, or application error. | Treat the save as failed. Do not show “saved”. Preserve the pending edits and report the error. |

**Show “saved” only after the promise resolves.** A durable batch is
acknowledged only when `await db.batch(...)` resolves after the strict
transaction completes. Showing “saved” before that point can tell a user data is
safe when it is not. If the promise is lost because the tab or browser process
died, reopen the database and compare the committed `version` and business keys
to decide what was acknowledged.
