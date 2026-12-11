#!/usr/bin/env sh
# Network reachability for the start lifecycle (offline start, see SoT/ARCHITECTURE.md).
# Rebuilding images/dependencies needs a registry; running the last build does not.
# WHARNEX_OFFLINE=1 forces offline, WHARNEX_OFFLINE=0 forces online; otherwise probe.

wharnex_registry_reachable() {
  case "${WHARNEX_OFFLINE:-}" in
    1) return 1 ;;
    0) return 0 ;;
  esac
  host=${WHARNEX_CONNECTIVITY_HOST:-registry-1.docker.io}
  if command -v curl >/dev/null 2>&1; then
    curl -sS -o /dev/null --connect-timeout 3 --max-time 5 "https://$host/" >/dev/null 2>&1
    return $?
  fi
  command -v getent >/dev/null 2>&1 && timeout 4 getent hosts "$host" >/dev/null 2>&1
}

# True when a previous successful build and its stack images can be started as-is.
wharnex_last_build_usable() {
  state=$("$1/scripts/project-state/location.sh" "$1" --locate) || return 1
  [ -f "$state/build-success" ] || [ -f "$state/build-previous-success" ] || return 1
  [ -x "$1/services/desktop/node_modules/.bin/electron" ]
}
