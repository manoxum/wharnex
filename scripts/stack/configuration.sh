# Checkout identity and external runtime paths; sourced by stack.sh.
STATE_DIR="$WHARNEX_PROJECT_STATE/state"
BRIDGE_DIR="$WHARNEX_PROJECT_STATE/bridge"
STACK_ENV="$STATE_DIR/stack.env"
POSTGRES_ENV="$STATE_DIR/postgres.env"
LEGACY_DATA="$WHARNEX_PROJECT_STATE/postgres/data"
POSTGRES_IMAGE=${WHARNESS_POSTGRES_IMAGE:-postgres:17-alpine}
# Optional per-checkout overrides (compose project name, ports). Gitignored,
# so two checkouts of this repo can each pin their own values without
# colliding when run concurrently.
[ -f "$WHARNEX_PROJECT_STATE/env" ] && . "$WHARNEX_PROJECT_STATE/env"
. "$ROOT/scripts/project-state/environment.sh"
# The Compose project identity used to be a SHA-256 hash of the absolute repo
# path, which made every checkout's resources (`wharness-<hash>`) opaque and
# gave two checkouts no way to choose their own name. It now comes from an
# explicit override or, by default, the checkout's own folder name, so
# `docker ps`/`docker compose ls` read as the project itself.
PROJECT=${WHARNESS_COMPOSE_PROJECT_NAME:-}
[ -n "$PROJECT" ] || PROJECT=$(basename "$ROOT" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9_-]+/-/g; s/^-+//; s/-+$//')
[ -n "$PROJECT" ] || PROJECT="wharness-project"
POSTGRES_VOLUME="wharness-postgres-$PROJECT"
TUNNEL_VOLUME="wharness-tunnel-$PROJECT"
MINIO_VOLUME="wharness-minio-$PROJECT"
LEGACY_CONTAINER="wharness-postgres-$PROJECT"
MIGRATION_MARKER="$STATE_DIR/stack-postgres-migrated-v1"
POSTGRES_RECONCILE_MARKER="$STATE_DIR/stack-postgres-reconciled-v2"
LEGACY_RECOVERY_CONTAINER="wharness-postgres-recovery-$PROJECT"
TUNNEL_MIGRATION_MARKER="$STATE_DIR/stack-tunnel-state-migrated-v1"
BACKEND_IMAGE="wharness-backend:$PROJECT"
FRONTEND_IMAGE="wharness-frontend:$PROJECT"
WEBAPP_IMAGE="wharness-webapp:$PROJECT"
TUNNEL_IMAGE="wharness-tunnel:$PROJECT"
# The gateway is the only published application port. It remains per-checkout
# so multiple Wharnex worktrees can run concurrently without collisions.
GATEWAY_PORT=${WHARNESS_GATEWAY_PORT:-6969}
INSTANCE_ID=${WHARNESS_INSTANCE_ID:-}
STACK_OPERATION_LOCK="$STATE_DIR/stack-operation.lock"
