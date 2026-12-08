#!/usr/bin/env bash

set -Eeuo pipefail

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
source "$SCRIPT_DIR/lib.sh"

usage() {
  cat <<'EOF'
Uso: bin/minio/install-sudo.sh [--env-file FICHEIRO]

Instala o MinIO e o cliente mc em /usr/local/bin, cria um utilizador de
sistema, configura /etc/default/minio e ativa minio.service.

Variáveis opcionais:
  MINIO_ACCESS_KEY, MINIO_SECRET_KEY, MINIO_BUCKET
  MINIO_API_PORT (ou MINIO_PORT_PUBLIC), MINIO_CONSOLE_PORT
  MINIO_BIND_ADDRESS (padrão: 127.0.0.1)
  MINIO_DATA_DIR (padrão: /var/lib/minio)
EOF
}

ENV_FILE=''
while (( $# )); do
  case "$1" in
    --env-file) [[ $# -ge 2 ]] || minio_die 'Falta o caminho depois de --env-file.'; ENV_FILE=$2; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) minio_die "Opção desconhecida: $1" ;;
  esac
done

[[ "$(uname -s)" == Linux ]] || minio_die 'Este instalador suporta apenas Linux.'
command -v systemctl >/dev/null 2>&1 || minio_die 'systemd não está disponível neste servidor.'
if [[ $EUID -eq 0 ]]; then
  SUDO=()
elif command -v sudo >/dev/null 2>&1; then
  SUDO=(sudo)
  "${SUDO[@]}" -v
else
  minio_die 'Este modo requer root ou sudo. Use install-user.sh sem sudo.'
fi

[[ -n "$ENV_FILE" ]] && minio_load_env_file "$ENV_FILE"
MINIO_DATA_DIR=${MINIO_DATA_DIR:-/var/lib/minio}
minio_apply_defaults

TMP_DIR=$(mktemp -d)
trap 'rm -rf -- "$TMP_DIR"' EXIT
minio_download_binaries "$TMP_DIR"

minio_log 'A instalar binários e diretório de dados...'
"${SUDO[@]}" install -m 0755 "$TMP_DIR/minio" /usr/local/bin/minio
"${SUDO[@]}" install -m 0755 "$TMP_DIR/mc" /usr/local/bin/mc
if ! getent group minio-user >/dev/null; then
  "${SUDO[@]}" groupadd --system minio-user
fi
if ! id minio-user >/dev/null 2>&1; then
  "${SUDO[@]}" useradd --system --no-create-home --gid minio-user --shell /usr/sbin/nologin minio-user
fi
"${SUDO[@]}" install -d -m 0750 -o minio-user -g minio-user "$MINIO_DATA_DIR"

minio_env_contents > "$TMP_DIR/minio.env"
"${SUDO[@]}" install -m 0640 -o root -g minio-user "$TMP_DIR/minio.env" /etc/default/minio

cat > "$TMP_DIR/minio.service" <<'EOF'
[Unit]
Description=MinIO Object Storage
Documentation=https://min.io/docs/minio/linux/index.html
Wants=network-online.target
After=network-online.target
AssertFileIsExecutable=/usr/local/bin/minio

[Service]
User=minio-user
Group=minio-user
EnvironmentFile=/etc/default/minio
ExecStart=/usr/local/bin/minio server $MINIO_OPTS $MINIO_VOLUMES
Restart=always
RestartSec=5s
LimitNOFILE=65536
TasksMax=infinity
TimeoutStopSec=infinity
SendSIGKILL=no
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF
"${SUDO[@]}" install -m 0644 "$TMP_DIR/minio.service" /etc/systemd/system/minio.service
"${SUDO[@]}" systemctl daemon-reload
"${SUDO[@]}" systemctl enable minio.service
"${SUDO[@]}" systemctl restart minio.service

if ! minio_wait_until_ready http 127.0.0.1; then
  "${SUDO[@]}" systemctl status minio.service --no-pager || true
  minio_die 'O serviço iniciou, mas não respondeu ao health check.'
fi
minio_create_bucket /usr/local/bin/mc

minio_log "Instalação concluída; bucket '${MINIO_BUCKET}' disponível."
minio_log "API: http://${MINIO_BIND_ADDRESS}:${MINIO_API_PORT}"
minio_log "Console: http://${MINIO_BIND_ADDRESS}:${MINIO_CONSOLE_PORT}"
minio_log 'Credenciais guardadas em /etc/default/minio (não foram impressas).'
minio_log 'Estado: sudo systemctl status minio | Logs: sudo journalctl -u minio -f'
if [[ "$MINIO_BIND_ADDRESS" == 127.0.0.1 || "$MINIO_BIND_ADDRESS" == localhost ]]; then
  minio_log 'O serviço está protegido em localhost; publique-o através de um proxy HTTPS.'
else
  minio_log 'AVISO: configure firewall e TLS antes de expor estas portas à Internet.'
fi
