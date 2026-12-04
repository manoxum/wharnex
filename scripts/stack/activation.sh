#!/usr/bin/env sh
# Application activation for stack.sh (extracted on touch, 2026-12-04).
#
# Backend, frontend and webapp are replaced with a rolling handover whenever
# the running stack supports it (scripts/stack/rolling.sh), so an activation
# leaves no interval without a live upstream. A stack that predates it, or a
# service that cannot roll, is recreated as before. The gateway is recreated
# only when its own configuration changed or it still resolves upstreams once.

# The gateway's mounted configuration is pinned to the file it was created with.
gateway_config_current() {
  gateway=$(compose ps -q gateway 2>/dev/null | head -1)
  [ -n "$gateway" ] || return 1
  docker exec "$gateway" cat /etc/nginx/conf.d/default.conf 2>/dev/null | cmp -s - "$ROOT/services/gateway/nginx.conf"
}

# Replaces each listed service; prints those that must be recreated instead.
roll_or_defer() {
  deferred=''
  for service in "$@"; do
    # stack.sh runs under `set -e`; the status is a decision, not a failure.
    # Progress goes to stderr: stdout carries only the deferred list.
    rolled=0
    roll_service "$service" 180 >&2 || rolled=$?
    case $rolled in
      0) ;;
      2) deferred="$deferred $service" ;;
      *) return 1 ;;
    esac
  done
  printf '%s\n' "$deferred"
}

recreate_services() {
  [ "$#" -gt 0 ] || return 0
  # Values come from closed service enums.
  # shellcheck disable=SC2086
  if ! compose up -d --force-recreate --no-deps "$@"; then
    compose logs --tail=80 "$@" >&2 || true
    return 1
  fi
  for service in "$@"; do service_ready "$service" 180 || return 1; done
}

activate_application() {
  require_docker
  ensure_credentials
  ensure_durable_services
  docker image inspect "$BACKEND_IMAGE" "$FRONTEND_IMAGE" "$WEBAPP_IMAGE" >/dev/null 2>&1 || {
    echo 'Wharnex application images are missing; run make build-stage first.' >&2
    return 1
  }

  old_backend=''
  old_frontend=''
  old_webapp=''
  backend_container=$(compose ps -q backend 2>/dev/null || true)
  frontend_container=$(compose ps -q frontend 2>/dev/null || true)
  webapp_container=$(compose ps -q webapp 2>/dev/null || true)
  [ -z "$backend_container" ] || old_backend=$(docker inspect -f '{{.Image}}' "$backend_container" 2>/dev/null || true)
  [ -z "$frontend_container" ] || old_frontend=$(docker inspect -f '{{.Image}}' "$frontend_container" 2>/dev/null || true)
  [ -z "$webapp_container" ] || old_webapp=$(docker inspect -f '{{.Image}}' "$webapp_container" 2>/dev/null || true)
  desired_backend=$(docker image inspect -f '{{.Id}}' "$BACKEND_IMAGE")
  desired_frontend=$(docker image inspect -f '{{.Id}}' "$FRONTEND_IMAGE")
  desired_webapp=$(docker image inspect -f '{{.Id}}' "$WEBAPP_IMAGE")

  # Reuse healthy application images only with the required process lifecycle.
  if application_runtime_ready "$backend_container" "$old_backend" "$desired_backend" \
    "$old_frontend" "$desired_frontend" "$old_webapp" "$desired_webapp"; then
    gateway_config_current || recreate_services gateway
    return $?
  fi

  changed=''
  [ "$old_backend" = "$desired_backend" ] || changed="$changed backend"
  [ "$old_frontend" = "$desired_frontend" ] || changed="$changed frontend"
  [ "$old_webapp" = "$desired_webapp" ] || changed="$changed webapp"
  # A lifecycle-only change (same images) cannot roll: recreate everything.
  [ -n "$changed" ] || changed=' backend frontend webapp gateway'
  # shellcheck disable=SC2086
  if deferred=$(roll_or_defer $changed); then
    recreate=$deferred
    if [ -n "$deferred" ] || ! roll_gateway_dynamic || ! gateway_config_current; then
      recreate="$recreate gateway"
    fi
    # shellcheck disable=SC2086
    if recreate_services $(printf '%s\n' $recreate | sort -u) && service_ready backend 120 && service_ready frontend 120 && service_ready webapp 120 && service_ready gateway 120; then
      backend_container=$(compose ps -q backend 2>/dev/null || true)
      frontend_container=$(compose ps -q frontend 2>/dev/null || true)
      webapp_container=$(compose ps -q webapp 2>/dev/null || true)
      running_backend=$(docker inspect -f '{{.Image}}' "$backend_container" 2>/dev/null || true)
      running_frontend=$(docker inspect -f '{{.Image}}' "$frontend_container" 2>/dev/null || true)
      running_webapp=$(docker inspect -f '{{.Image}}' "$webapp_container" 2>/dev/null || true)
      if [ "$running_backend" = "$desired_backend" ] && [ "$running_frontend" = "$desired_frontend" ] && [ "$running_webapp" = "$desired_webapp" ]; then
        return 0
      fi
      printf 'Wharnex application rollout selected stale image IDs: backend=%s/%s frontend=%s/%s webapp=%s/%s.\n' \
        "$running_backend" "$desired_backend" "$running_frontend" "$desired_frontend" "$running_webapp" "$desired_webapp" >&2
    fi
  fi

  echo 'Wharnex application rollout failed; restoring previous application images when available.' >&2
  compose logs --tail=80 backend frontend webapp gateway >&2 || true
  if [ -n "$old_backend" ] && [ -n "$old_frontend" ] && [ -n "$old_webapp" ]; then
    docker image tag "$old_backend" "$BACKEND_IMAGE"
    docker image tag "$old_frontend" "$FRONTEND_IMAGE"
    docker image tag "$old_webapp" "$WEBAPP_IMAGE"
    if compose up -d --force-recreate --no-deps backend frontend webapp gateway && service_ready backend 120 && service_ready frontend 120 && service_ready webapp 120 && service_ready gateway 120; then
      echo 'Previous Wharnex application containers restored after failed rollout.' >&2
    else
      echo 'Previous Wharnex application containers could not be restored automatically.' >&2
      compose logs --tail=80 backend frontend webapp gateway >&2 || true
    fi
  fi
  return 1
}

activate_selected_services() {
  require_docker
  ensure_credentials
  ensure_durable_services
  [ "$#" -gt 0 ] || return 0
  rolling=''
  recreate=''
  for service in "$@"; do
    case "$service" in
      backend|frontend|webapp) rolling="$rolling $service" ;;
      tunnel|gateway) recreate="$recreate $service" ;;
      terminal) ensure_terminal_service ;;
      *) echo "Invalid Wharnex activation service: $service" >&2; return 2 ;;
    esac
  done
  # shellcheck disable=SC2086
  deferred=$(roll_or_defer $rolling) || return 1
  for service in $deferred; do
    case "$service" in
      # A gateway that resolved upstreams once must be recreated with them.
      frontend|webapp) recreate="$recreate $service gateway" ;;
      *) recreate="$recreate $service" ;;
    esac
  done
  # shellcheck disable=SC2086
  recreate_services $(printf '%s\n' $recreate | sort -u)
}
