#!/usr/bin/env bash

set -Eeuo pipefail

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
source "$SCRIPT_DIR/lib.sh"

usage() {
  cat <<'EOF'
Uso:
  MINIO_ACCESS_KEY=... MINIO_SECRET_KEY=... \
    bin/minio/configure-external.sh --endpoint URL [opções]

Opções:
  --env-file FICHEIRO   Ficheiro a atualizar (padrão: .env.main)
  --endpoint URL        URL S3/MinIO, por exemplo https://s3.example.com
  --bucket NOME         Bucket (padrão: valor atual ou kaxafirme)
  --access-key VALOR    Também pode usar a variável MINIO_ACCESS_KEY
  --secret-key VALOR    Também pode usar a variável MINIO_SECRET_KEY
  --no-backup            Não criar cópia .backup-TIMESTAMP

As credenciais por variável de ambiente evitam gravá-las no histórico do shell.
EOF
}

ENV_FILE=.env.main
ENDPOINT=''
CREATE_BACKUP=true
while (( $# )); do
  case "$1" in
    --env-file) [[ $# -ge 2 ]] || minio_die 'Falta o caminho de --env-file.'; ENV_FILE=$2; shift 2 ;;
    --endpoint) [[ $# -ge 2 ]] || minio_die 'Falta o URL de --endpoint.'; ENDPOINT=$2; shift 2 ;;
    --bucket) [[ $# -ge 2 ]] || minio_die 'Falta o nome de --bucket.'; MINIO_BUCKET=$2; shift 2 ;;
    --access-key) [[ $# -ge 2 ]] || minio_die 'Falta o valor de --access-key.'; MINIO_ACCESS_KEY=$2; shift 2 ;;
    --secret-key) [[ $# -ge 2 ]] || minio_die 'Falta o valor de --secret-key.'; MINIO_SECRET_KEY=$2; shift 2 ;;
    --no-backup) CREATE_BACKUP=false; shift ;;
    -h|--help) usage; exit 0 ;;
    *) minio_die "Opção desconhecida: $1" ;;
  esac
done

[[ -f "$ENV_FILE" ]] || minio_die "Ficheiro não encontrado: $ENV_FILE"
[[ -n "$ENDPOINT" ]] || minio_die 'Informe --endpoint.'
minio_load_env_file "$ENV_FILE"
MINIO_BUCKET=${MINIO_BUCKET:-kaxafirme}
[[ -n ${MINIO_ACCESS_KEY:-} ]] || minio_die 'Informe MINIO_ACCESS_KEY pela variável de ambiente ou opção.'
[[ -n ${MINIO_SECRET_KEY:-} ]] || minio_die 'Informe MINIO_SECRET_KEY pela variável de ambiente ou opção.'

ENDPOINT=${ENDPOINT%/}
[[ "$ENDPOINT" =~ ^https?://[A-Za-z0-9._-]+(:[0-9]+)?$ ]] ||
  minio_die 'Endpoint inválido. Use http(s)://host[:porta], sem caminho.'
if [[ "$ENDPOINT" == https://* ]]; then
  MINIO_USE_SSL=true
  DEFAULT_PORT=443
else
  MINIO_USE_SSL=false
  DEFAULT_PORT=80
fi
AUTHORITY=${ENDPOINT#*://}
if [[ "$AUTHORITY" == *:* ]]; then
  MINIO_PORT=${AUTHORITY##*:}
else
  MINIO_PORT=$DEFAULT_PORT
fi

[[ "$MINIO_ACCESS_KEY" =~ ^[^[:space:]#=]+$ ]] || minio_die 'Access key contém caracteres incompatíveis com ficheiro .env.'
[[ "$MINIO_SECRET_KEY" =~ ^[^[:space:]#]+$ ]] || minio_die 'Secret key contém caracteres incompatíveis com ficheiro .env.'
[[ "$MINIO_BUCKET" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ ]] || minio_die 'Nome de bucket S3 inválido.'

if [[ "$CREATE_BACKUP" == true ]]; then
  BACKUP_FILE="${ENV_FILE}.backup-$(date +%Y%m%d%H%M%S)"
  cp -p -- "$ENV_FILE" "$BACKUP_FILE"
  minio_log "Backup criado: $BACKUP_FILE"
fi

update_env_key() {
  local key=$1 value=$2 temporary
  temporary=$(mktemp "${ENV_FILE}.tmp.XXXXXX")
  awk -v key="$key" -v replacement="${key}=${value}" '
    BEGIN { updated = 0 }
    $0 ~ "^[[:space:]]*" key "=" {
      if (!updated) print replacement
      updated = 1
      next
    }
    { print }
    END {
      if (!updated) print replacement
    }
  ' "$ENV_FILE" > "$temporary"
  chmod --reference="$ENV_FILE" "$temporary" 2>/dev/null || chmod 0600 "$temporary"
  mv -- "$temporary" "$ENV_FILE"
}

update_env_key MINIO_ENDPOINT "$ENDPOINT"
update_env_key MINIO_PORT "$MINIO_PORT"
update_env_key MINIO_USE_SSL "$MINIO_USE_SSL"
update_env_key MINIO_ACCESS_KEY "$MINIO_ACCESS_KEY"
update_env_key MINIO_SECRET_KEY "$MINIO_SECRET_KEY"
update_env_key MINIO_BUCKET "$MINIO_BUCKET"

minio_log "Configuração externa gravada em $ENV_FILE."
minio_log "Endpoint: $ENDPOINT | Bucket: $MINIO_BUCKET | SSL: $MINIO_USE_SSL"
minio_log 'Recrie o serviço backend para aplicar as novas variáveis.'
