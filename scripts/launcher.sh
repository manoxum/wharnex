#!/usr/bin/env sh
set -eu

# OS shortcut entrypoint. It keeps the splash visible through source validation,
# an optional update, and recovery of the last built Desktop when needed.
ROOT=${WHARNESS_ROOT:-$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)}
LOG_DIR="$ROOT/.harness/logs"
LOG_FILE="$LOG_DIR/launcher.log"
[ ! -f "$ROOT/.harness/env" ] || . "$ROOT/.harness/env"
# Shared with start.sh, so `make start` run directly from a terminal shows
# the same short splash as this OS shortcut instead of only this entrypoint
# doing it.
. "$ROOT/scripts/splash-lib.sh"
. "$ROOT/scripts/launcher/update.sh"

mkdir -p "$LOG_DIR" "$ROOT/.harness/run"

# IDE-integrated terminals and automation hosts may export this Electron-only
# compatibility switch. If it reaches the native launcher, the splash binary
# executes launcher-splash.mjs as plain Node and the OS shortcut appears to be
# a different/broken instance even though `make start` later sanitizes its own
# Electron child. Both entrypoints must cross the same native runtime boundary.
unset ELECTRON_RUN_AS_NODE 2>/dev/null || true

trap 'wharnex_splash_close' EXIT
trap 'exit 130' INT
trap 'exit 143' HUP TERM

# The splash is its own minimal Electron process. It writes the ready marker
# only after its frameless window can be shown, which is the lifecycle barrier
# before any stop/build/start work may begin.
if ! wharnex_splash_open 'A verificar o código do projeto…'; then
  wharnex_splash_show_failure
  echo 'Wharnex launcher splash did not become ready.' >&2
  exit 1
fi

if ! wharnex_launcher_start; then
  wharnex_splash_show_failure
  exit 1
fi
