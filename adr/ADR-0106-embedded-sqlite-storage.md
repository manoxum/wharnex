# ADR-0106 — SQLite as the default application database

Date: 2026-12-08. Status: accepted by operator request.

## Decision

Use embedded SQLite in both native Desk and the single-host Docker/server deployment.
Use the pure-Go driver, WAL, FULL synchronous commits, foreign keys, bounded busy
waits and immediate write transactions. Multiple readers may run concurrently;
writers serialize through SQLite. Store the database and its WAL on local durable
storage shared by every replacement backend. Network filesystems and independent
multi-host replicas sharing a file are unsupported. Do not describe this change as
a measured performance improvement without representative measurements.

Keep the shipped PostgreSQL adapter for source migration and rollback. Existing
PostgreSQL installations remain on their authoritative database until a verified,
offline migration publishes a complete SQLite database. Never select an empty
SQLite file merely because the old service is missing. Do not delete the old
cluster/volume. Stale rollback after new SQLite writes requires reverse migration;
returning blindly to the old database would lose those new writes.

Public identifiers, events, session bodies, transcripts, task dedupe/claim/lease
semantics, encrypted vault records and operational retention remain unchanged.
The SQLite boundary adapts only application-owned SQL, never planner commands.
Transaction advisory locks become immediate write transactions; process leadership
uses kernel file locks, released on process death, separately from SQL transactions.
No lock may be silently discarded without its equivalent ownership boundary.

Migration reads a repeatable source snapshot while application writers are stopped,
copies every owned table with exact IDs, validates row counts/content and integrity,
and publishes by an atomic operation which refuses an existing destination. Failure
leaves the source and previously published database unchanged. Migration must be
repeatable and must report unsupported schema instead of dropping columns/records.

## Identity compatibility

SQLite retains all shipped session/task/chat natural identifiers byte-for-byte.
Tables that already expose sid/uid retain immutable values and numeric primary keys;
new records in those tables use generated numeric IDs and UUIDs. PostgreSQL identity
rules remain applicable to the compatibility backend. The operator's storage change
does not authorize renumbering historical records or changing HTTP/IPC identifiers.

Relational timestamps retain PostgreSQL microsecond precision and use one fixed UTC
representation in SQLite. Embedded JSON evidence remains byte-preserved during copy.
