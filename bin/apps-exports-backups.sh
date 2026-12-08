cd "$(dirname "$(readlink -f "$0")")/.."

# Selecionar o melhor env para o ambiente
echo "BACKUP-EXPORTS CURRENT DIR IS: $(pwd)"
source bin/src/env.sh
source bin/src/compose-configs.sh


sudo VERSION="${VERSION:-v1.0.0}"  docker --config $(pwd) compose\
  -p "${PROJECT}" \
  --env-file "${USING_ENV}" \
  exec -it postgres.divida.srv bin/backup.sh "$@"