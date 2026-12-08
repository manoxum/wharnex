cd "$(dirname "$(readlink -f "$0")")/.."
echo "CONTAINER-EXPORTS CURRENT DIR IS: $(pwd)"

source bin/src/env.sh

BACKUP_HOME="$(pwd)/volumes/backups/containers";
mkdir -p "${BACKUP_HOME}"


# Exportar os contêineres
for container in $(docker ps -a --filter label=com.docker.compose.project="${PROJECT:-deploy-divida}" -q); do
  container_name=$(docker inspect --format '{{.Name}}' "$container" | sed 's/\//_/g')  # Ajustar o nome do container para evitar barra "/"
  echo "Exportando o container ${container_name}..."

  instance_name=${container_name};
  EXTENSION="tar.gz"
  TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
  LATEST_FILE="${instance_name}-latest.${EXTENSION}"
  PERSISTENT_FILE="${instance_name}-backup-${TIMESTAMP}.${EXTENSION}"
  FOREVER_FILE="${instance_name}-forever-${TIMESTAMP}.${EXTENSION}"



  # Efetua o dump apenas se não houver argumentos ou se o primeiro for "backup"
  if [ "$1" = "latest" ]; then
      echo "🔄 Executando backup latest..."
      docker export "$container" | docker run --rm -i -v "${BACKUP_HOME}:/backup" alpine sh -c "gzip -9 > /backup/${LATEST_FILE}"
      echo "✅ Backup salvo em ${BACKUP_HOME}/${LATEST_FILE}"
  fi

  # Efetua o dump apenas se não houver argumentos ou se o primeiro for "backup"
  if [ "$1" = "persistent" ]; then
      echo "🔄 Executando backup persistent..."
      docker export "$container" | docker run --rm -i -v "${BACKUP_HOME}:/backup" alpine sh -c "gzip -9 > /backup/${PERSISTENT_FILE}"
      echo "✅ Backup salvo em ${BACKUP_HOME}/${PERSISTENT_FILE}"
  fi

  # Efetua o dump apenas se não houver argumentos ou se o primeiro for "backup"
  if [ "$1" = "forever" ]; then
      echo "🔄 Executando backup Permanente..."
      docker export "$container" | docker run --rm -i -v "${BACKUP_HOME}:/backup" alpine sh -c "gzip -9 > /backup/${FOREVER_FILE}"
      echo "✅ Backup salvo em ${BACKUP_HOME}/${FOREVER_FILE}"
  fi

  echo "${TIMESTAMP}" | sudo tee "${BACKUP_HOME}/TIMESTAMP"
  sudo find "${BACKUP_HOME}" -type f -name "${instance_name}-backup-*.${EXTENSION}" -mtime "+5" -exec rm {} \;
done
