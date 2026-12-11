#!/usr/bin/env sh
# Shared stack credentials and explicit storage selection; never print this environment.
ensure_credentials() {
  mkdir -p "$STATE_DIR" "$BRIDGE_DIR/tmp"
  chmod 700 "$STATE_DIR" "$BRIDGE_DIR" "$BRIDGE_DIR/tmp"
  if [ ! -f "$POSTGRES_ENV" ]; then
    umask 077
    {
      printf 'POSTGRES_USER=wharness\n'
      printf 'POSTGRES_DB=wharness\n'
      printf 'POSTGRES_PASSWORD=%s\n' "$(secret_hex)"
    } >"$POSTGRES_ENV"
  fi
  chmod 600 "$POSTGRES_ENV"

  user=$(sed -n 's/^POSTGRES_USER=//p' "$POSTGRES_ENV" | head -n 1)
  database=$(sed -n 's/^POSTGRES_DB=//p' "$POSTGRES_ENV" | head -n 1)
  password=$(sed -n 's/^POSTGRES_PASSWORD=//p' "$POSTGRES_ENV" | head -n 1)
  [ "$user" = wharness ] && [ "$database" = wharness ] && [ -n "$password" ] || {
    echo 'Wharnex PostgreSQL credentials are incomplete or incompatible.' >&2
    exit 1
  }

  token=$(sed -n 's/^WHARNESS_TUNNEL_API_TOKEN=//p' "$STACK_ENV" 2>/dev/null | head -n 1 || true)
  [ -n "$token" ] || token=$(secret_hex)
  minio_user=$(sed -n 's/^WHARNESS_MINIO_ROOT_USER=//p' "$STACK_ENV" 2>/dev/null | head -n 1 || true)
  [ -n "$minio_user" ] || minio_user=wharness
  minio_password=$(sed -n 's/^WHARNESS_MINIO_ROOT_PASSWORD=//p' "$STACK_ENV" 2>/dev/null | head -n 1 || true)
  [ -n "$minio_password" ] || minio_password=$(secret_hex)
  docker_gid=$(stat -c '%g' /var/run/docker.sock 2>/dev/null || true)
  [ -n "$docker_gid" ] || { echo 'Cannot resolve Docker socket group id.' >&2; exit 1; }

  selected_database_engine=$(storage_database_engine)
  selected_database_url=$(storage_database_url "$selected_database_engine" "$password")
  umask 077
  stack_env_tmp=$(mktemp "$STATE_DIR/stack.env.tmp.XXXXXX")
  {
    printf 'COMPOSE_PROJECT_NAME=%s\n' "$PROJECT"
    printf 'WHARNESS_STACK_ID=%s\n' "$PROJECT"
    printf 'WHARNESS_ROOT=%s\n' "$ROOT"
    printf 'WHARNESS_HOME=%s\n' "$HOME"
    printf 'WHARNESS_UID=%s\n' "$(id -u)"
    printf 'WHARNESS_GID=%s\n' "$(id -g)"
    printf 'WHARNESS_DOCKER_GID=%s\n' "$docker_gid"
    printf 'WHARNESS_STATE_DIR=%s\n' "$STATE_DIR"
    printf 'WHARNESS_BRIDGE_DIR=%s\n' "$BRIDGE_DIR"
    printf 'WHARNESS_POSTGRES_VOLUME=%s\n' "$POSTGRES_VOLUME"
    printf 'WHARNESS_TUNNEL_VOLUME=%s\n' "$TUNNEL_VOLUME"
    printf 'WHARNESS_MINIO_VOLUME=%s\n' "$MINIO_VOLUME"
    printf 'WHARNESS_DATABASE_PASSWORD=%s\n' "$password"
    printf 'WHARNEX_DATABASE_ENGINE=%s\n' "$selected_database_engine"
    printf 'HARNESS_DATABASE_URL=%s\n' "$selected_database_url"
    printf 'WHARNESS_TUNNEL_API_TOKEN=%s\n' "$token"
    printf 'WHARNESS_MINIO_ROOT_USER=%s\n' "$minio_user"
    printf 'WHARNESS_MINIO_ROOT_PASSWORD=%s\n' "$minio_password"
    printf 'WHARNESS_GATEWAY_PORT=%s\n' "$GATEWAY_PORT"
    printf 'WHARNESS_INSTANCE_ID=%s\n' "$INSTANCE_ID"
    printf 'VITE_WHARNEX_DEVELOPMENT_MODE=%s\n' "$(frontend_diagnostics_mode "$ROOT/.env")"
  } >"$stack_env_tmp"
  mv -f "$stack_env_tmp" "$STACK_ENV"
  chmod 600 "$STACK_ENV"
}
