#!/usr/bin/env sh
# Update and recovery policy for the installed launcher.
. "$ROOT/scripts/launcher/startup.sh"

wharnex_launcher_make() (
  cd "$ROOT" || exit 1
  # start.sh reuses the splash this launcher already opened.
  export WHARNESS_LAUNCHER_AUTOSTART_DOCKER=1 WHARNESS_LAUNCHER_SPLASH_ACTIVE=1
  wharnex_splash_run make "$@"
)

wharnex_launcher_start_previous() (
  if ! wharnex_last_build_usable "$ROOT"; then
    echo 'No previous successful Wharnex build is available for recovery startup.'
    exit 1
  fi
  wharnex_splash_update 'Atualização adiada. A iniciar a última versão disponível…'
  export WHARNEX_BOOT_PREVIOUS=1
  wharnex_launcher_make start || exit 1
  if command -v notify-send >/dev/null 2>&1; then
    notify-send 'Wharnex' 'A última versão disponível foi iniciada. Consulte o registo do launcher.' >/dev/null 2>&1 || true
  fi
)

wharnex_launcher_start() {
  wharnex_startup_prepare || return 1
  if [ "${WHARNEX_BOOT_PREVIOUS:-0}" = 1 ]; then
    wharnex_launcher_start_previous
    return $?
  fi
  if [ -f "$WHARNEX_PROJECT_STATE/build-success" ] && WHARNESS_ROOT="$ROOT" "$ROOT/scripts/source-fingerprint.sh" matches; then
    wharnex_splash_update 'A iniciar o Desktop…'
    wharnex_launcher_make start || wharnex_launcher_start_previous
    return $?
  fi

  if wharnex_last_build_usable "$ROOT" && ! wharnex_registry_reachable; then
    printf '%s registry unavailable; deferring the source update.\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')"
    wharnex_launcher_start_previous
    return $?
  fi

  printf '%s source fingerprint changed or build missing; staging update before stopping Desktop.\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')"
  wharnex_splash_update 'A compilar a nova versão. Isto pode demorar alguns minutos…'
  if wharnex_launcher_make build; then
    if wharnex_startup_activation_ready; then
      wharnex_splash_update 'Nova versão pronta. A reiniciar o Desktop…'
      wharnex_launcher_make stop && wharnex_launcher_make start
    else
      wharnex_launcher_start_previous
    fi
  else
    printf '%s update build failed; trying the last successful build.\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')"
    wharnex_launcher_start_previous
  fi
} >>"$LOG_FILE" 2>&1
