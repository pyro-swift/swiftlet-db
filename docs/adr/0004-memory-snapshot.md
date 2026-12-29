# ADR 0004: Portable in-memory snapshots

**Decision:** Export committed data with `db.snapshot()`. Use
`restoreSnapshot(value)` to create a fresh database. There is no in-place
restore: an invalid snapshot cannot overwrite a live database or notify its
subscribers. Restoring starts at version zero; creating indexes and subscribing
are the caller's choice.

The v1 wire format is a plain object:
```json
{"format":"swiftlet-db-snapshot","formatVersion":1,"collections":[{"name":"orders","records":[{"id":1},{"id":"1"}]}]}
```
Collections and records use insertion order, including empty collections.
Names and IDs remain values, not object keys. All records use the same validation
as inserts. JSON drops the sign of numeric zero. If a record contains `-0`, the
writer emits `0` and records its location in that collection's optional
`negativeZeros` list, as `[zeroBasedRecordIndex, fieldName]`. Other rows and
ordinary strings need no escaping.

Readers reject unknown versions or fields, duplicate names or IDs and invalid
data rather than guessing. A wire change requires a new format version.
Snapshots do not carry subscriptions, indexes, history, storage access or the
identity of an offline database. The IndexedDB schema and backup formats in
ADRs 0002 and 0003 remain unchanged.

At implementation, the full core ESM bundle measured 8,333 bytes with
esbuild and gzip -9, up 670 bytes from 7,663 on v1.2.1. The release budget
is 10,240 bytes; no runtime dependencies were added.
