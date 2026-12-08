#!/usr/bin/env bash

set -Eeuo pipefail

INSTALL_DIR=${MINIO_USER_INSTALL_DIR:-"$HOME/.local/share/kaxafirme-minio"}
if ! command -v node >/dev/null 2>&1 && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  export NVM_DIR="$HOME/.nvm"
  set +eu
  # shellcheck disable=SC1090
  source "$NVM_DIR/nvm.sh" || true
  set -e
  nvm use --silent default >/dev/null
  set -u
fi
PM2_HOME=${PM2_HOME:-"$INSTALL_DIR/pm2-home"}
PM2="$INSTALL_DIR/pm2/node_modules/.bin/pm2"
SERVICE_NAME=${MINIO_PM2_NAME:-kaxafirme-minio}
LAUNCHER="$INSTALL_DIR/run-minio.sh"
export PM2_HOME

[[ -x "$PM2" ]] || { printf 'PM2 não encontrado em %s\n' "$PM2" >&2; exit 1; }
[[ -x "$LAUNCHER" ]] || { printf 'Launcher não encontrado em %s\n' "$LAUNCHER" >&2; exit 1; }

start_service() {
  if "$PM2" describe "$SERVICE_NAME" >/dev/null 2>&1; then
    "$PM2" restart "$SERVICE_NAME"
  else
    "$PM2" start "$LAUNCHER" --name "$SERVICE_NAME" --time --restart-delay 5000
  fi
  "$PM2" save --force >/dev/null
}

ensure_service() {
  if ! "$PM2" describe "$SERVICE_NAME" >/dev/null 2>&1; then
    "$PM2" resurrect >/dev/null 2>&1 || true
  fi

  local pid
  pid=$("$PM2" pid "$SERVICE_NAME" 2>/dev/null | tail -n 1 || true)
  if [[ -z "$pid" || "$pid" == 0 ]]; then
    start_service >/dev/null
  fi
}

case "${1:-status}" in
  start) start_service ;;
  ensure) ensure_service ;;
  restart) "$PM2" restart "$SERVICE_NAME"; "$PM2" save --force >/dev/null ;;
  stop) "$PM2" stop "$SERVICE_NAME"; "$PM2" save --force >/dev/null ;;
  status) "$PM2" describe "$SERVICE_NAME" ;;
  logs) "$PM2" logs "$SERVICE_NAME" --lines "${2:-100}" ;;
  delete) "$PM2" delete "$SERVICE_NAME"; "$PM2" save --force >/dev/null ;;
  *)
    printf 'Uso: %s {start|ensure|restart|stop|status|logs [linhas]|delete}\n' "$0" >&2
    exit 2
    ;;
esac
