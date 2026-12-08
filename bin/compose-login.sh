# Carregar o arquivo .env de acordo com a prioridade
cd $(dirname "$0")/..

# Selecionar o melhor env para o ambiente
source bin/src/env.sh
source bin/src/compose-configs.sh
source bin/src/compose-files.sh

echo "Login using DOCKERHUB: ${DOCKERHUB:-$(cat DOCKERHUB)}"
VERSION="${VERSION:-v1.0.0}" docker --config $(pwd) login \
    --username "${DOCKERHUB:-$(cat DOCKERHUB)}"


