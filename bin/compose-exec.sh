cd $(dirname "$0")/..

# Selecionar o melhor env para o ambiente
source bin/src/env.sh
source bin/src/compose-configs.sh
source bin/src/compose-files.sh


sudo VERSION="${VERSION:-v1.0.0}" docker --config $(pwd) compose\
  -p "${PROJECT}" \
  --env-file "${USING_ENV}" \
  --profile "${PROFILE}" \
  "${@:2}" \
  exec -it ${1}  bash
