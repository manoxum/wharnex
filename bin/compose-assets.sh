# Carregar o arquivo .env de acordo com a prioridade
cd $(dirname "$0")/..

source bin/src/env.sh
source bin/src/compose-configs.sh
source bin/src/compose-files.sh

if [ -f docker-compose.assets.sh ]; then
 source docker-compose.assets.sh;
fi;