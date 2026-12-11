#!/usr/bin/env sh
# Human reset-data plumbing. The caller already obtained the typed reset confirmation.
sqlite_admin() {
  docker compose --project-name "$PROJECT" --env-file "$ROOT/.harness/state/stack.env" -f "$ROOT/compose.yml" \
    run --rm --no-deps -e WHARNEX_RESET_CONFIRM='RESET WHARNEX' --entrypoint /usr/local/bin/wharnex-db \
    backend -sqlite-file "$ROOT/.harness/state/wharnex.sqlite" "$@"
}
sqlite_reset_backup() {
  sqlite_backup_dir="$HOME/wharnex-reset-backup-$(date +%Y%m%d-%H%M%S)"
  mkdir -m 700 -p "$sqlite_backup_dir"
  printf 'Backing up SQLite to %s/wharnex.sqlite\n' "$sqlite_backup_dir"
  sqlite_admin -backup-sqlite "$sqlite_backup_dir/wharnex.sqlite"
}
sqlite_reset_records() {
  docker compose --project-name "$PROJECT" --env-file "$ROOT/.harness/state/stack.env" -f "$ROOT/compose.yml" stop backend
  sqlite_admin -reset-sqlite
}
