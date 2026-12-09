#!/usr/bin/env sh
. "$ROOT/scripts/stack/storage/credentials.sh"

storage_migration_ready() {
  [ -f "$STATE_DIR/wharnex.sqlite.migration.json" ] &&
    head -c 64 "$STATE_DIR/wharnex.sqlite.migration.json" | grep -Eq '^\{"version":1,"verified":true,"report":'
}
storage_database_engine() {
  requested_engine=${WHARNEX_DATABASE_ENGINE:-auto}
  case "$requested_engine" in auto|sqlite|postgres) ;; *) echo 'Invalid WHARNEX_DATABASE_ENGINE (auto, sqlite or postgres).' >&2; return 1 ;; esac
  [ "$requested_engine" != postgres ] || { printf 'postgres\n'; return; }
  if storage_migration_ready || [ -f "$STATE_DIR/wharnex.sqlite.initialized" ]; then printf 'sqlite\n'; return; fi
  previous_engine=$(sed -n 's/^WHARNEX_DATABASE_ENGINE=//p' "$STACK_ENV" 2>/dev/null | head -n 1 || true)
  if [ "$requested_engine" = auto ] && [ "$previous_engine" = sqlite ]; then printf 'sqlite\n'; return; fi
  if [ -f "$MIGRATION_MARKER" ] || [ -f "$POSTGRES_RECONCILE_MARKER" ] || [ -f "$LEGACY_DATA/PG_VERSION" ] || docker volume inspect "$POSTGRES_VOLUME" >/dev/null 2>&1; then
    if [ "$requested_engine" = sqlite ]; then echo 'Existing PostgreSQL data requires a verified offline migration before SQLite cutover.' >&2; return 1; fi
    printf 'postgres\n'
  else printf 'sqlite\n'; fi
}
storage_database_url() {
  if [ "$1" = postgres ]; then printf 'postgres://wharness:%s@database:5432/wharness?sslmode=disable\n' "$2"
  else
    # Encode URI delimiters without depending on a host runtime/toolchain.
    sqlite_path=$(printf '%s' "$STATE_DIR/wharnex.sqlite" | sed 's/%/%25/g; s/?/%3F/g; s/#/%23/g; s/ /%20/g')
    printf 'sqlite:%s\n' "$sqlite_path"
  fi
}
database_enabled() {
  if [ -f "$STACK_ENV" ]; then
    configured_engine=$(sed -n 's/^WHARNEX_DATABASE_ENGINE=//p' "$STACK_ENV" | head -n 1)
    case "$configured_engine" in postgres) return 0 ;; sqlite) return 1 ;; esac
  fi
  [ "$(storage_database_engine)" = postgres ]
}
storage_durable_services() {
  if database_enabled; then printf 'database minio\n'; else printf 'minio\n'; fi
}
