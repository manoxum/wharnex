#!/bin/bash

cd "$(dirname "$0")/.."

# Selecionar o melhor env para o ambiente
source bin/src/env.sh
source bin/src/compose-configs.sh
source bin/src/compose-files.sh

export DOCKER_BUILDKIT=1
export COMPOSE_DOCKER_CLI_BUILD=1

# Lista opcional de serviços passada via argumentos
TARGET_SERVICES=("$@")
max_attempts=10

# Obter todos os serviços, caso nenhum argumento tenha sido passado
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

for service in "${SERVICES[@]}"; do
  echo "Pushing service: $service"
  attempt=1  # Reinicia o contador para cada serviço

  while (( attempt <= max_attempts )); do
    echo "Tentativa $attempt de $max_attempts..."

    VERSION="${VERSION:-v1.0.0}" docker --config "$(pwd)" compose \
      -p "${PROJECT}" \
      --env-file "${USING_ENV}" \
      --profile "${PROFILE}" \
      "${COMPOSE_FILES[@]}" \
      push "$service"

    if [[ $? -eq 0 ]]; then
      echo "Comando executado com sucesso na tentativa $attempt."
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
    echo "Falhou após $max_attempts tentativas para o serviço '$service'."
    exit 1
  fi
done
