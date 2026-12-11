# SQLite application storage

Wharnex uses SQLite for new native Desk and canonical Docker/server installations.
The backend embeds the database driver; no database server or database port is
needed. The default file is `state/wharnex.sqlite` under the native data directory,
or `.harness/state/wharnex.sqlite` for the Compose checkout.

This is single-host storage on a local disk. All replacement backends must share
that same durable file and kernel locks. WAL permits concurrent readers; immediate
transactions serialize writers, including task claims, deduplication, transcript
merges and knowledge revision updates. FULL synchronous commits preserve durability.
Do not put the database on a network filesystem or deploy independent writable
copies behind a load balancer.

## Existing installations

An existing PostgreSQL installation keeps its original database until offline
migration succeeds. A verified migration receipt selects SQLite at the next
canonical start. Existing PostgreSQL containers, clusters and volumes are retained;
they are not deleted or reset. A missing established SQLite file causes an error,
not an empty replacement or an automatic return to stale PostgreSQL data.

Migration preserves public IDs, complete session bodies, private artifact pointers,
events, transcripts, task payloads/leases, operational history, holds and sealed
UI-test sessions. The retired Orchestrator tables remain inert historical data.
Column order differences from older ALTER migrations are accepted; unknown tables
or missing columns fail closed. Every copied table is checked by row count and a
canonical SHA-256 content digest, followed by SQLite integrity verification.

The migration tool refuses an active runtime owner and an existing destination.
It never overwrites the source. Keep the application stopped until cutover is
complete: starting the old application again can create new PostgreSQL writes
which are not in an earlier SQLite snapshot.

## Docker/server cutover

Build the updated application image first, while the existing installation still
uses PostgreSQL. The new backend retains that compatibility adapter. Take an
independent PostgreSQL backup including its schema before the maintenance window.

Stop all backend replicas using this checkout's Compose project. Keep its database
service running. Run the newly built backend image as a one-shot tool with the
same state bind mount and the existing PostgreSQL configuration:

```sh
docker compose --env-file .harness/state/stack.env --profile legacy-postgres stop backend
docker compose --env-file .harness/state/stack.env --profile legacy-postgres \
  run --rm --no-deps --entrypoint /usr/local/bin/wharnex-db backend \
  -sqlite-file /absolute/checkout/.harness/state/wharnex.sqlite
```

Use the same explicit project name as the installation when its name was overridden.
Replace the absolute path with the mounted checkout path. The tool reads
`HARNESS_DATABASE_URL` from the service configuration; no password belongs in argv.
It emits only counts and content hashes. Do not publish a private database backup.

After success, `make start` selects SQLite and leaves the legacy database volume
intact. Verify chats, histories and the queue. The old PostgreSQL container may be
stopped explicitly after verification. Do not remove its volume during rollout.
An explicit `WHARNEX_DATABASE_ENGINE=postgres` override keeps compatibility mode;
remove that override when intentionally cutting over to the verified SQLite copy.

## Native Desk cutover

Quit Desk and stop its supervisor, so no application backend can restart during
migration. Start only the old bundled PostgreSQL server against its existing data
folder, retaining its configured loopback port and authentication. Set
`WHARNEX_MIGRATION_DATABASE_URL` privately to that local database URL and run the
packaged `bin/wharnex-db` (`.exe` on Windows):

```text
wharnex-db -sqlite-file <absolute-native-data-directory>/state/wharnex.sqlite
```

The original cluster remains untouched. After success, stop that temporary database
server and start Desk normally. New installations skip PostgreSQL downloads,
initdb, createdb and the PostgreSQL supervisor process entirely.

## Backups, resets and rollback

Never copy only the main file of a live WAL database. The packaged tool creates a
consistent online backup, verifies it and refuses to overwrite a destination:

```text
wharnex-db -sqlite-file <active-file> -backup-sqlite <new-absolute-backup-file>
```

The existing human-confirmed `reset-data` flow now backs up and clears the selected
SQLite database; it does not drop tables in a retained PostgreSQL backup. Direct
`-reset-sqlite` also requires `WHARNEX_RESET_CONFIRM=RESET WHARNEX` and exclusive
runtime ownership. Reset preserves the database file/schema and engine selection.

Before any SQLite writes, the original PostgreSQL backup is a rollback source.
After SQLite accepts new work, blindly returning to that old database loses those
new records. Stop the application and migrate SQLite into a compatible **empty**
PostgreSQL destination instead:

```text
wharnex-db -direction sqlite-to-postgres -sqlite-file <active-file>
```

Set `WHARNEX_MIGRATION_DATABASE_URL` privately to that destination. For installations
with retired historical tables, prepare an empty clone of the original pre-migration
schema first. The tool refuses to discard those tables or invent their old schema.
It verifies every copied row and advances numeric identity sequences before commit.
Only point the application at that verified destination after success.
