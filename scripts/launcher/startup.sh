#!/usr/bin/env sh
# Shared startup policy for the OS launcher and direct make start.
. "$ROOT/scripts/stack/connectivity.sh"

wharnex_startup_reuse_previous() {
  if ! wharnex_last_build_usable "$ROOT"; then
    printf '%s\n' 'No previous successful Wharnex build is available. Resolve pending self-evolution and stop Desktop/terminal services before migrating project state.' >&2
    return 1
  fi
  export WHARNEX_BOOT_PREVIOUS=1
}

wharnex_startup_prepare() {
  [ "${WHARNEX_DEFER_PROJECT_STATE_MIGRATION:-0}" = 1 ] || return 0
  printf '%s\n' 'Wharnex update deferred: project-state migration is pending. Resolve unfinished self-evolution and fully stop Desktop/terminal services to activate the update.'
  wharnex_startup_reuse_previous
}

wharnex_startup_activation_ready() {
  if [ -f "$WHARNEX_PROJECT_STATE/build-success" ] && WHARNESS_ROOT="$ROOT" "$ROOT/scripts/source-fingerprint.sh" matches; then
    return 0
  fi
  printf '%s\n' 'Wharnex build returned without a current activated source fingerprint; the update remains pending.'
  return 1
}
