# Define a lista de arquivos em ordem de prioridade
cd "$(dirname "$(readlink -f "$0")")/.."
echo "VOLUMES-EXPORTS CURRENT DIR IS: $(pwd)"

source bin/src/env.sh

BACKUP_HOME="$(pwd)/volumes/backups/volumes";
mkdir -p "${BACKUP_HOME}"

for volume in $(docker volume ls --filter label=com.docker.compose.project="${PROJECT:-deploy-divida}" -q); do


    instance_name=${volume};
    EXTENSION="tar.gz"
    TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
    LATEST_FILE="${instance_name}-latest.${EXTENSION}"
    PERSISTENT_FILE="${instance_name}-backup-${TIMESTAMP}.${EXTENSION}"
    FOREVER_FILE="${instance_name}-forever-${TIMESTAMP}.${EXTENSION}"



    # Efetua o dump apenas se não houver argumentos ou se o primeiro for "backup"
    if [ "$1" = "latest" ]; then
        echo "🔄 Executando backup latest..."
        docker run --rm -v "${volume}":/data -v $(pwd)/volumes/backups/"volumes":/backup alpine sh -c "tar -czvf /backup/${LATEST_FILE} -C /data ."
        echo "✅ Backup salvo em ${BACKUP_HOME}/${LATEST_FILE}"
    fi

    # Efetua o dump apenas se não houver argumentos ou se o primeiro for "backup"
    if [ "$1" = "persistent" ]; then
        echo "🔄 Executando backup persistent..."
        docker run --rm -v "${volume}":/data -v $(pwd)/volumes/backups/"volumes":/backup alpine sh -c "tar -czvf /backup/${PERSISTENT_FILE} -C /data ."
        echo "✅ Backup salvo em ${BACKUP_HOME}/${PERSISTENT_FILE}"
    fi

    # Efetua o dump apenas se não houver argumentos ou se o primeiro for "backup"
    if [ "$1" = "forever" ]; then
        echo "🔄 Executando backup Permanente..."
        docker run --rm -v "${volume}":/data -v $(pwd)/volumes/backups/"volumes":/backup alpine sh -c "tar -czvf /backup/${FOREVER_FILE} -C /data ."
        echo "✅ Backup salvo em ${BACKUP_HOME}/${FOREVER_FILE}"
    fi

    echo "${TIMESTAMP}" | sudo tee "${BACKUP_HOME}/TIMESTAMP"
    sudo find "${BACKUP_HOME}" -type f -name "${instance_name}-backup-*.${EXTENSION}" -mtime "+${BACKUP_KEEPFILES:-7}" -exec rm {} \;
done

