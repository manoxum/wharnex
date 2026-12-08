#!/usr/bin/env bash

set -Eeuo pipefail

report_error() {
  local status=$1 line=$2
  printf '[minio] ERRO: falha na linha %s (código %s).\n' "$line" "$status" >&2
}
trap 'report_error "$?" "$LINENO"' ERR

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
source "$SCRIPT_DIR/lib.sh"

usage() {
  cat <<'EOF'
Uso: bin/minio/install-user.sh [--env-file FICHEIRO] [--install-dir DIRETÓRIO]

Instala MinIO sem sudo dentro do HOME. Usa PM2 (instalado localmente via npm)
para reiniciar o processo após falhas e, quando crontab existe, cria um
watchdog a cada 5 minutos para recuperar também após reinício do servidor.

Limitações: o alojamento precisa permitir executar binários Linux, abrir uma
porta TCP e manter processos em background. Se alguma destas ações estiver
bloqueada, use armazenamento S3 externo com configure-external.sh.
EOF
}

ENV_FILE=''
INSTALL_DIR=${MINIO_USER_INSTALL_DIR:-"$HOME/.local/share/kaxafirme-minio"}
while (( $# )); do
  case "$1" in
    --env-file) [[ $# -ge 2 ]] || minio_die 'Falta o caminho depois de --env-file.'; ENV_FILE=$2; shift 2 ;;
    --install-dir) [[ $# -ge 2 ]] || minio_die 'Falta o caminho depois de --install-dir.'; INSTALL_DIR=$2; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) minio_die "Opção desconhecida: $1" ;;
  esac
done

[[ "$(uname -s)" == Linux ]] || minio_die 'Este instalador suporta apenas Linux.'
[[ $EUID -ne 0 ]] || minio_die 'Este modo foi feito para utilizadores sem root; execute como utilizador normal.'
TMP_DIR=$(mktemp -d)
trap 'rm -rf -- "$TMP_DIR"' EXIT

NVM_VERSION=${KAXAFIRME_NVM_VERSION:-v0.40.6}
NODE_VERSION=${KAXAFIRME_NODE_VERSION:-node}
NVM_DIR=${NVM_DIR:-"$HOME/.nvm"}
export NVM_DIR
if [[ ! -s "$NVM_DIR/nvm.sh" ]]; then
  minio_log "A instalar NVM ${NVM_VERSION} no HOME..."
  touch "$HOME/.bashrc"
  minio_download "https://raw.githubusercontent.com/nvm-sh/nvm/${NVM_VERSION}/install.sh" "$TMP_DIR/install-nvm.sh"
  PROFILE="$HOME/.bashrc" bash "$TMP_DIR/install-nvm.sh"
fi
[[ -s "$NVM_DIR/nvm.sh" ]] || minio_die 'NVM não foi instalado corretamente.'
NVM_SOURCE_STATUS=0
set +eu
# shellcheck disable=SC1090
source "$NVM_DIR/nvm.sh" || NVM_SOURCE_STATUS=$?
set -eu
command -v nvm >/dev/null 2>&1 || minio_die 'O ficheiro nvm.sh existe, mas não carregou a função nvm.'
if (( NVM_SOURCE_STATUS != 0 )); then
  minio_log "NVM carregado com aviso (código ${NVM_SOURCE_STATUS}); a corrigir a versão padrão..."
fi
minio_log 'A instalar/atualizar para a versão mais recente do Node.js...'
set +u
nvm install "$NODE_VERSION"
nvm alias default "$NODE_VERSION"
nvm use "$NODE_VERSION"
set -u
hash -r
for SHELL_PROFILE in "$HOME/.bashrc" "$HOME/.bash_profile"; do
  touch "$SHELL_PROFILE"
  if ! grep -Fq '# kaxafirme-node-default' "$SHELL_PROFILE"; then
    cat >> "$SHELL_PROFILE" <<'PROFILE'

# kaxafirme-node-default
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
nvm use --silent default >/dev/null 2>&1
PROFILE
  fi
done
command -v npm >/dev/null 2>&1 || minio_die 'npm não ficou disponível após a instalação.'
command -v node >/dev/null 2>&1 || minio_die 'node não ficou disponível após a instalação.'
NODE_BIN_DIR=$(dirname "$(command -v node)")
minio_log "Node.js $(node --version) definido como padrão; npm $(npm --version)."

[[ -n "$ENV_FILE" ]] && minio_load_env_file "$ENV_FILE"
MINIO_DATA_DIR=${MINIO_DATA_DIR:-"$INSTALL_DIR/data"}
minio_apply_defaults

BIN_DIR="$INSTALL_DIR/bin"
PM2_DIR="$INSTALL_DIR/pm2"
CONFIG_FILE="$INSTALL_DIR/minio.env"
LAUNCHER="$INSTALL_DIR/run-minio.sh"
USER_BIN_DIR="$HOME/.local/bin"
CONTROL_BIN="$USER_BIN_DIR/minio-userctl"
mkdir -p "$BIN_DIR" "$MINIO_DATA_DIR" "$PM2_DIR" "$USER_BIN_DIR"
chmod 0700 "$INSTALL_DIR" "$MINIO_DATA_DIR"

minio_download_binaries "$TMP_DIR"
install -m 0755 "$TMP_DIR/minio" "$BIN_DIR/minio"
install -m 0755 "$TMP_DIR/mc" "$BIN_DIR/mc"

if ! "$BIN_DIR/minio" --version >/dev/null 2>&1; then
  minio_die 'O alojamento não permitiu executar o binário MinIO. Use um endpoint S3 externo.'
fi

minio_env_contents > "$CONFIG_FILE"
chmod 0600 "$CONFIG_FILE"
cat > "$LAUNCHER" <<EOF
#!/usr/bin/env bash
set -Eeuo pipefail
set -a
source $(printf '%q' "$CONFIG_FILE")
set +a
exec $(printf '%q' "$BIN_DIR/minio") server \$MINIO_OPTS "\$MINIO_VOLUMES"
EOF
chmod 0700 "$LAUNCHER"

minio_log 'A instalar o supervisor PM2 localmente através do npm...'
npm install --no-audit --no-fund --omit=dev --prefix "$PM2_DIR" "pm2@${MINIO_PM2_VERSION:-latest}"
install -m 0755 "$SCRIPT_DIR/userctl.sh" "$CONTROL_BIN"

export MINIO_USER_INSTALL_DIR="$INSTALL_DIR"
"$CONTROL_BIN" start

if ! minio_wait_until_ready http 127.0.0.1; then
  "$CONTROL_BIN" status || true
  minio_die 'O MinIO não respondeu. O provedor pode bloquear a porta ou processos persistentes; consulte os logs com minio-userctl logs.'
fi
minio_create_bucket "$BIN_DIR/mc"

if command -v crontab >/dev/null 2>&1; then
  CRON_MARKER='# kaxafirme-minio-watchdog'
  CRON_COMMAND="*/5 * * * * PATH=$(printf '%q' "${NODE_BIN_DIR}:/usr/local/bin:/usr/bin:/bin") MINIO_USER_INSTALL_DIR=$(printf '%q' "$INSTALL_DIR") $(printf '%q' "$CONTROL_BIN") ensure >/dev/null 2>&1 $CRON_MARKER"
  CRON_FILE=$(mktemp)
  { crontab -l 2>/dev/null || true; } | awk -v marker="$CRON_MARKER" 'index($0, marker) == 0' > "$CRON_FILE"
  printf '%s\n' "$CRON_COMMAND" >> "$CRON_FILE"
  crontab "$CRON_FILE"
  rm -f -- "$CRON_FILE"
  minio_log 'Watchdog instalado no crontab (verificação a cada 5 minutos).'
else
  minio_log 'AVISO: crontab indisponível; o PM2 recupera quedas enquanto o servidor não reiniciar.'
fi

minio_log "Instalação sem sudo concluída; bucket '${MINIO_BUCKET}' disponível."
minio_log "API: http://${MINIO_BIND_ADDRESS}:${MINIO_API_PORT}"
minio_log "Console: http://${MINIO_BIND_ADDRESS}:${MINIO_CONSOLE_PORT}"
minio_log "Controlo: $CONTROL_BIN {status|logs|restart|stop}"
minio_log "Credenciais guardadas em $CONFIG_FILE (permissão 600)."
if [[ "$MINIO_BIND_ADDRESS" == 127.0.0.1 || "$MINIO_BIND_ADDRESS" == localhost ]]; then
  minio_log 'O serviço está em localhost. No A2/cPanel, peça um proxy HTTPS para as portas ou use S3 externo.'
else
  minio_log 'AVISO: não exponha MinIO sem firewall e TLS/reverse proxy HTTPS.'
fi
