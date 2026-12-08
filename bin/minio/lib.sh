#!/usr/bin/env bash

set -Eeuo pipefail

minio_log() {
  printf '[minio] %s\n' "$*"
}

minio_die() {
  printf '[minio] ERRO: %s\n' "$*" >&2
  exit 1
}

minio_trim() {
  local value=$1
  value="${value#"${value%%[![:space:]]*}"}"
  value="${value%"${value##*[![:space:]]}"}"
  printf '%s' "$value"
}

# Loads only the MinIO keys used by these installers. The file is parsed as
# data and is never sourced, so shell commands in an env file are not run.
minio_load_env_file() {
  local env_file=$1 line key value
  [[ -f "$env_file" ]] || minio_die "Ficheiro de ambiente não encontrado: $env_file"

  while IFS= read -r line || [[ -n "$line" ]]; do
    line=${line%$'\r'}
    line=$(minio_trim "$line")
    [[ -z "$line" || "$line" == \#* ]] && continue
    [[ "$line" == export\ * ]] && line=${line#export }
    [[ "$line" == *=* ]] || continue

    key=$(minio_trim "${line%%=*}")
    case "$key" in
      MINIO_ACCESS_KEY|MINIO_SECRET_KEY|MINIO_BUCKET|MINIO_API_PORT|MINIO_PORT|MINIO_PORT_PUBLIC|MINIO_CONSOLE_PORT|MINIO_BIND_ADDRESS|MINIO_DATA_DIR)
        ;;
      *) continue ;;
    esac

    value=$(minio_trim "${line#*=}")
    if [[ ${#value} -ge 2 ]]; then
      if [[ "${value:0:1}" == '"' && "${value: -1}" == '"' ]] ||
         [[ "${value:0:1}" == "'" && "${value: -1}" == "'" ]]; then
        value=${value:1:${#value}-2}
      fi
    fi
    [[ -n ${!key+x} ]] || printf -v "$key" '%s' "$value"
  done < "$env_file"
}

minio_random_hex() {
  local bytes=$1
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "$bytes"
  else
    od -An -N "$bytes" -tx1 /dev/urandom | tr -d ' \n'
  fi
}

minio_apply_defaults() {
  MINIO_ACCESS_KEY=${MINIO_ACCESS_KEY:-"minio_$(minio_random_hex 8)"}
  MINIO_SECRET_KEY=${MINIO_SECRET_KEY:-$(minio_random_hex 24)}
  MINIO_BUCKET=${MINIO_BUCKET:-kaxafirme}
  MINIO_API_PORT=${MINIO_API_PORT:-${MINIO_PORT_PUBLIC:-${MINIO_PORT:-9000}}}
  MINIO_CONSOLE_PORT=${MINIO_CONSOLE_PORT:-9001}
  MINIO_BIND_ADDRESS=${MINIO_BIND_ADDRESS:-127.0.0.1}

  [[ "$MINIO_ACCESS_KEY" =~ ^[A-Za-z0-9._-]{3,}$ ]] ||
    minio_die 'MINIO_ACCESS_KEY deve ter pelo menos 3 caracteres seguros.'
  [[ ${#MINIO_SECRET_KEY} -ge 8 ]] ||
    minio_die 'MINIO_SECRET_KEY deve ter pelo menos 8 caracteres.'
  [[ "$MINIO_BUCKET" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ ]] ||
    minio_die 'MINIO_BUCKET deve ser um nome S3 válido (3-63 caracteres, minúsculas).'
  [[ "$MINIO_API_PORT" =~ ^[0-9]+$ ]] && (( MINIO_API_PORT >= 1 && MINIO_API_PORT <= 65535 )) ||
    minio_die 'Porta da API MinIO inválida.'
  [[ "$MINIO_CONSOLE_PORT" =~ ^[0-9]+$ ]] && (( MINIO_CONSOLE_PORT >= 1 && MINIO_CONSOLE_PORT <= 65535 )) ||
    minio_die 'Porta do console MinIO inválida.'
  [[ "$MINIO_API_PORT" != "$MINIO_CONSOLE_PORT" ]] || minio_die 'As portas da API e do console devem ser diferentes.'
}

minio_architecture() {
  case "$(uname -m)" in
    x86_64|amd64) printf 'amd64' ;;
    aarch64|arm64) printf 'arm64' ;;
    *) minio_die "Arquitetura não suportada automaticamente: $(uname -m)" ;;
  esac
}

minio_download() {
  local url=$1 destination=$2
  if command -v curl >/dev/null 2>&1; then
    curl --fail --location --retry 4 --connect-timeout 15 --output "$destination" "$url"
  elif command -v wget >/dev/null 2>&1; then
    wget --tries=4 --timeout=15 --output-document="$destination" "$url"
  else
    minio_die 'É necessário ter curl ou wget.'
  fi
}

minio_verify_checksum() {
  local file=$1 checksum_url=$2 checksum_file expected actual
  checksum_file="${file}.sha256sum"
  minio_download "$checksum_url" "$checksum_file"
  expected=$(awk 'NR == 1 {print $1}' "$checksum_file")
  [[ "$expected" =~ ^[a-fA-F0-9]{64}$ ]] || minio_die "Checksum inválido recebido de $checksum_url"

  if command -v sha256sum >/dev/null 2>&1; then
    actual=$(sha256sum "$file" | awk '{print $1}')
  elif command -v shasum >/dev/null 2>&1; then
    actual=$(shasum -a 256 "$file" | awk '{print $1}')
  else
    minio_die 'É necessário ter sha256sum ou shasum para validar o download.'
  fi
  [[ "$actual" == "$expected" ]] || minio_die "Checksum não confere para $(basename "$file")"
}

minio_download_binaries() {
  local destination=$1 arch server_url mc_url
  arch=$(minio_architecture)
  mkdir -p "$destination"
  server_url=${MINIO_SERVER_URL:-"https://dl.min.io/server/minio/release/linux-${arch}/minio"}
  mc_url=${MINIO_MC_URL:-"https://dl.min.io/client/mc/release/linux-${arch}/mc"}

  minio_log "A descarregar MinIO para linux-${arch}..."
  minio_download "$server_url" "$destination/minio"
  minio_verify_checksum "$destination/minio" "${MINIO_SERVER_CHECKSUM_URL:-${server_url}.sha256sum}"
  minio_download "$mc_url" "$destination/mc"
  minio_verify_checksum "$destination/mc" "${MINIO_MC_CHECKSUM_URL:-${mc_url}.sha256sum}"
  chmod 0755 "$destination/minio" "$destination/mc"
}

minio_env_contents() {
  printf 'MINIO_ROOT_USER=%q\n' "$MINIO_ACCESS_KEY"
  printf 'MINIO_ROOT_PASSWORD=%q\n' "$MINIO_SECRET_KEY"
  printf 'MINIO_VOLUMES=%q\n' "$MINIO_DATA_DIR"
  printf 'MINIO_OPTS=%q\n' "--address ${MINIO_BIND_ADDRESS}:${MINIO_API_PORT} --console-address ${MINIO_BIND_ADDRESS}:${MINIO_CONSOLE_PORT}"
}

minio_wait_until_ready() {
  local scheme=${1:-http} host=${2:-127.0.0.1} attempt
  command -v curl >/dev/null 2>&1 || return 0
  for attempt in $(seq 1 30); do
    if curl --fail --silent --show-error "${scheme}://${host}:${MINIO_API_PORT}/minio/health/live" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  return 1
}

minio_create_bucket() {
  local mc_binary=$1 mc_home
  mc_home=$(mktemp -d)
  trap 'rm -rf -- "$mc_home"' RETURN
  MC_CONFIG_DIR="$mc_home" "$mc_binary" alias set local "http://127.0.0.1:${MINIO_API_PORT}" \
    "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" >/dev/null
  MC_CONFIG_DIR="$mc_home" "$mc_binary" mb --ignore-existing "local/${MINIO_BUCKET}" >/dev/null
  rm -rf -- "$mc_home"
  trap - RETURN
}
