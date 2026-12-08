#!/bin/bash

# Caminhos base
DOCKER_CLI_HOME="$(dirname "$(readlink -f "$0")")"
cd "${DOCKER_CLI_HOME}" || exit 1
DOCKER_CLI_HOME=$(pwd)
cd .. || exit 1
DEPLOY_HOME=$(pwd)

# Carrega variáveis e composições
source bin/src/env.sh
source bin/src/compose-configs.sh
source bin/src/compose-files.sh

# Compila dockerize
tsc -p "${DOCKER_CLI_HOME}/dockerize" | echo "ok"

# Detecta diretório de imagens
if [ -d "${DEPLOY_HOME}/images" ]; then
  IMAGES_DIR="${DEPLOY_HOME}/images"
elif [ -d "${DEPLOY_HOME}/services" ]; then
  IMAGES_DIR="${DEPLOY_HOME}/services"
fi

# Executa dockerize se aplicável
if [ -n "${IMAGES_DIR}" ]; then
  echo "Preparando imagens localizado em ${IMAGES_DIR} ..."
  IMAGES="${IMAGES_DIR}" \
  node "${DOCKER_CLI_HOME}/dockerize"
else
  echo "Nenhum diretório de imagem localizado..."
fi

# Ativa modo buildkit
export DOCKER_BUILDKIT=1
export COMPOSE_DOCKER_CLI_BUILD=1

# Argumentos: serviços opcionais
TARGET_SERVICES=("$@")
max_attempts=20

# Se não foram passados serviços, pega todos
if [[ ${#TARGET_SERVICES[@]} -eq 0 ]]; then
  mapfile -t SERVICES < <(
    VERSION="${VERSION:-v1.0.0}" docker --config "$(pwd)" compose \
      -p "${PROJECT}" \
      --env-file "${USING_ENV}" \
      --profile "${PROFILE}" \
      "${COMPOSE_FILES[@]}" \
      config --services
  )
else
  SERVICES=("${TARGET_SERVICES[@]}")
fi

# Loop de build com retry
for service in "${SERVICES[@]}"; do
  echo "Buildando serviço: $service"
  attempt=1

  while (( attempt <= max_attempts )); do
    echo "Tentativa $attempt de $max_attempts..."

    VERSION="${VERSION:-v1.0.0}" docker --config "$(pwd)" compose \
      -p "${PROJECT}" \
      --env-file "${USING_ENV}" \
      --profile "${PROFILE}" \
      "${COMPOSE_FILES[@]}" \
      build "$service"

    if [[ $? -eq 0 ]]; then
      echo "Build realizado com sucesso na tentativa $attempt."
      break
    else
      ((attempt++))
      echo "Erro na tentativa $((attempt - 1)). Tentando novamente em..."
      for i in {10..1}; do
        echo "$i..."
        sleep 1
      done
      echo "Trying again!"
    fi
  done

  if (( attempt > max_attempts )); then
    echo "Falhou após $max_attempts tentativas no serviço '$service'."
    exit 1
  fi
done
