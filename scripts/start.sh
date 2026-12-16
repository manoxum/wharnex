#!/usr/bin/env sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=${WHARNESS_ROOT:-$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)}
WHARNEX_PROJECT_STATE=$("$ROOT/scripts/project-state/location.sh" "$ROOT" --runtime)
. "$ROOT/scripts/project-state/environment.sh"
# O arranque pelo launcher só precisa da stack; a distribuição nativa requer os alvos desk explícitos.
RUN_DIR="$WHARNEX_PROJECT_STATE/run"
LOG_DIR="$WHARNEX_PROJECT_STATE/logs"
PID_FILE="$RUN_DIR/coordinator.pid"
LOG_FILE="$LOG_DIR/desktop.log"
BUILD_STAMP="$WHARNEX_PROJECT_STATE/build-success"
SOURCE_FINGERPRINT="$ROOT/scripts/source-fingerprint.sh"
# Optional per-checkout overrides (Electron profile dir, etc). Gitignored.
[ -f "$WHARNEX_PROJECT_STATE/env" ] && . "$WHARNEX_PROJECT_STATE/env"
. "$ROOT/scripts/project-state/environment.sh"
# IDE terminals export Electron-as-Node mode; the splash and the Desktop must
# never inherit it, exactly as in launcher.sh (AGENTS.md §9).
unset ELECTRON_RUN_AS_NODE 2>/dev/null || true
# Host ports UI Lab may reach from inside the up-whx-link (adr/ADR-0089).
if [ -n "${WHARNEX_UP_LINK_HOST_PORTS:-}" ]; then export WHARNEX_UP_LINK_HOST_PORTS; fi
# A `make start` run directly from a terminal, outside the installed
# launcher, previously left WHARNESS_DESKTOP_USER_DATA_DIR unset. Electron
# then fell back to its own default profile directory instead of the
# launcher's, so a plain `make start` opened what was effectively a
# different, unauthenticated instance (separate Chromium profile, separate
# ChatGPT login) from the one the desktop shortcut already uses. Resolve the
# same canonical profile install-dev.sh installs the launcher with, unless
# the caller already set one explicitly.
. "$SCRIPT_DIR/desktop-profile.sh"

mkdir -p "$RUN_DIR" "$LOG_DIR"

alive() {
  [ -n "${1:-}" ] && kill -0 "$1" 2>/dev/null
}

if [ -f "$PID_FILE" ]; then
  pid=$(cat "$PID_FILE" 2>/dev/null || true)
  if alive "$pid"; then
    # A launcher invocation while the coordinator is alive must bring the
    # Desktop back to the foreground. On Linux, signal the already-isolated
    # Electron instead of launching another Chromium process on the host.
    if [ "$(uname -s 2>/dev/null || printf unknown)" = "Linux" ]; then
      focus_pid=$(cat "$RUN_DIR/electron-main.pid" 2>/dev/null || true)
      wrapper_pid=$(cat "$RUN_DIR/electron.pid" 2>/dev/null || true)
      focus_parent=$(awk '/^PPid:/ { print $2 }' "/proc/$focus_pid/status" 2>/dev/null || true)
      if ! alive "$focus_pid" || [ "$focus_parent" != "$wrapper_pid" ] || ! kill -USR1 "$focus_pid" 2>/dev/null; then
        echo 'Wharnex coordinator is running without a reachable Desktop; use make restart.' >&2
        exit 1
      fi
    else
      focus_electron="$ROOT/services/desktop/node_modules/.bin/electron"
      nohup env WHARNESS_DESKTOP_USER_DATA_DIR="${WHARNESS_DESKTOP_USER_DATA_DIR:-}" "$focus_electron" "$ROOT/services/desktop/main.mjs" \
        >>"$LOG_FILE" 2>&1 </dev/null &
    fi
    printf 'Wharnex Desktop is already running (pid %s).\n' "$pid"
    printf 'Requested foreground handoff to the running Desktop.\n'
    printf 'Use: make status | make logs | make stop\n'
    exit 0
  fi
  rm -f "$PID_FILE"
fi

# `make start` run directly from a terminal is otherwise indistinguishable
# from the installed OS launcher except for the splash it shows first. When
# WHARNESS_LAUNCHER_SPLASH_ACTIVE is set, the launcher already owns one
# around this call (see launcher.sh), so a second splash here would just be a
# redundant window flashing on top of it.
. "$SCRIPT_DIR/splash-lib.sh"
own_splash=0
if [ "${WHARNESS_LAUNCHER_SPLASH_ACTIVE:-}" != 1 ]; then
  trap 'wharnex_start_result=$?; [ "$wharnex_start_result" -eq 0 ] || wharnex_splash_show_failure; wharnex_splash_close' EXIT
  trap 'exit 130' INT
  trap 'exit 143' HUP TERM
  if wharnex_splash_open 'A verificar o código do projeto…'; then
    own_splash=1
  else
    wharnex_splash_close
  fi
fi

WHARNESS_ROOT="$ROOT" WHARNESS_SERVICES_MODE=stack wharnex_splash_run "$ROOT/scripts/orphan-recovery.sh"

build_required=''
. "$SCRIPT_DIR/launcher/startup.sh"
wharnex_startup_prepare || exit 1
if [ "${WHARNEX_BOOT_PREVIOUS:-0}" = 1 ]; then
  if ! wharnex_last_build_usable "$ROOT"; then
    echo 'No previous successful Wharnex build is available for recovery startup.' >&2
    exit 1
  fi
  echo 'Wharnex update is pending; starting the last available build.'
elif [ ! -f "$BUILD_STAMP" ]; then
  build_required='no successful build is recorded'
elif ! WHARNESS_ROOT="$ROOT" "$SOURCE_FINGERPRINT" matches; then
  build_required='source fingerprint changed'
fi

if [ -n "$build_required" ]; then
  if wharnex_last_build_usable "$ROOT" && ! wharnex_registry_reachable; then
    # Rebuilding images and dependencies needs a registry. Offline, the last
    # successful build still runs, so start it and leave the update pending.
    printf 'Sem acesso à rede (%s); a iniciar a última versão compilada. A atualização fica pendente.\n' "$build_required"
    WHARNEX_BOOT_PREVIOUS=1
  else
    printf 'Wharnex build is required (%s); rebuilding before startup...\n' "$build_required"
    [ "$own_splash" -eq 1 ] && wharnex_splash_update 'A compilar a nova versão. Isto pode demorar alguns minutos…' || true
    if ! (cd "$ROOT" && wharnex_splash_run make build); then
      if wharnex_last_build_usable "$ROOT" && ! wharnex_registry_reachable; then
        printf 'A compilação falhou sem acesso à rede; a iniciar a última versão compilada.\n' >&2
        WHARNEX_BOOT_PREVIOUS=1
      else
        exit 1
      fi
    elif ! wharnex_startup_activation_ready; then
      wharnex_startup_reuse_previous || exit 1
    fi
  fi
fi

[ "$own_splash" -eq 1 ] && wharnex_splash_update 'A iniciar o Desktop…' || true

if [ ! -x "$ROOT/services/desktop/node_modules/.bin/electron" ]; then
  echo 'Electron dependencies are missing. Run: make build' >&2
  exit 1
fi

if [ "$(uname -s 2>/dev/null || printf unknown)" = "Linux" ]; then
  WHARNESS_ROOT="$ROOT" wharnex_splash_run "$ROOT/scripts/electron-runtime.sh" check
  WHARNESS_LINUX_SANDBOX_MODE=$(WHARNESS_ROOT="$ROOT" "$ROOT/scripts/electron-runtime.sh" mode)
  WHARNESS_ELECTRON_BINARY=$(WHARNESS_ROOT="$ROOT" "$ROOT/scripts/electron-runtime.sh" path)
  export WHARNESS_LINUX_SANDBOX_MODE WHARNESS_ELECTRON_BINARY
  unset CHROME_DEVEL_SANDBOX 2>/dev/null || true
fi

# Gateway/backend/frontend/webapp/PostgreSQL/tunnel/terminal are persistent Compose services.
# The Desktop reaches backend and frontend exclusively through the gateway.
stack_action=ensure
[ "${WHARNEX_BOOT_PREVIOUS:-0}" != 1 ] || stack_action=ensure-previous
WHARNESS_ROOT="$ROOT" wharnex_splash_run "$ROOT/scripts/stack.sh" "$stack_action"

# In recovery, use the recorded port of the existing stack.
GATEWAY_PORT=$(sed -n 's/^WHARNESS_GATEWAY_PORT=//p' "$WHARNEX_PROJECT_STATE/state/stack.env" 2>/dev/null | head -n 1)
[ -n "$GATEWAY_PORT" ] || GATEWAY_PORT=6969

: > "$LOG_FILE"
(
  cd "$ROOT/services/desktop"
  session_launcher=''
  if command -v setsid >/dev/null 2>&1; then session_launcher=setsid; fi
  nohup $session_launcher env \
    WHARNESS_ROOT="$ROOT" \
    WHARNESS_RUNTIME_DIR="$RUN_DIR" \
    WHARNESS_SERVICES_MODE=stack \
    WHARNESS_API_URL="http://127.0.0.1:$GATEWAY_PORT" \
    WHARNESS_FRONTEND_URL="http://127.0.0.1:$GATEWAY_PORT" \
    WHARNESS_DESKTOP_USER_DATA_DIR="${WHARNESS_DESKTOP_USER_DATA_DIR:-}" \
    WHARNESS_INSTANCE_ID="${WHARNESS_INSTANCE_ID:-}" \
    WHARNESS_RUNNER_IMAGE="${WHARNESS_RUNNER_IMAGE:-kernl-runner:local}" \
    WHARNESS_OZONE_PLATFORM="${WHARNESS_OZONE_PLATFORM:-auto}" \
    WHARNESS_LINUX_SANDBOX_MODE="${WHARNESS_LINUX_SANDBOX_MODE:-}" \
    WHARNESS_ELECTRON_BINARY="${WHARNESS_ELECTRON_BINARY:-}" \
    WHARNESS_BEHAVIOR_PROBE="${WHARNESS_BEHAVIOR_PROBE:-}" \
    node lifecycle/dev.mjs >>"$LOG_FILE" 2>&1 </dev/null &
  echo $! > "$PID_FILE"
)

pid=$(cat "$PID_FILE")
i=0
while [ "$i" -lt 120 ]; do
  if ! alive "$pid"; then
    echo 'Wharnex Desktop failed to start. Last log lines:' >&2
    tail -n 60 "$LOG_FILE" >&2 || true
    rm -f "$PID_FILE"
    exit 1
  fi
  electron_ok=0
  if [ -f "$RUN_DIR/electron.pid" ]; then
    ep=$(cat "$RUN_DIR/electron.pid" 2>/dev/null || true)
    alive "$ep" && electron_ok=1 || true
  fi
  if [ "$electron_ok" -eq 1 ] && \
     curl -fsS "http://127.0.0.1:$GATEWAY_PORT/api/health" >/dev/null 2>&1 && \
     curl -fsS "http://127.0.0.1:$GATEWAY_PORT/" >/dev/null 2>&1; then
    printf 'Wharnex Desktop started.\n'
    printf '  coordinator: %s\n' "$pid"
    printf '  gateway:     http://127.0.0.1:%s (Compose)\n' "$GATEWAY_PORT"
    printf '  logs:        %s\n' "$LOG_FILE"
    exit 0
  fi
  i=$((i + 1))
  sleep 0.25
done

echo 'Wharnex Desktop did not become fully ready. Last log lines:' >&2
tail -n 60 "$LOG_FILE" >&2 || true
exit 1
