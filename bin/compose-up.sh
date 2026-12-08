cd $(dirname "$0")/..

# Selecionar o melhor env para o ambiente
source bin/src/env.sh
source bin/src/compose-configs.sh
source bin/src/compose-files.sh

VERSION="${VERSION:-v1.0.0}" docker --config $(pwd) compose\
  -p "${PROJECT}" \
  --env-file "${USING_ENV}" \
  --profile "${PROFILE}" \
  "${COMPOSE_FILES[@]}" \
  "${@:2}" \
  up -d
