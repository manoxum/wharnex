#!/bin/bash

# ==============================================================================
# STACK-CTL: Gestor Avançado de Dados PostgreSQL para Docker Compose
# Local: ~/bin/stack-ctl
# ==============================================================================

# --- Configurações Padrão ---
PROJECT="flocoto"
SERVICE="postgres"
TARGET_ENV="dev"
DB_USER="postgres"
BASE_BACKUP_DIR="$HOME/backups"

COMMAND=$1

# --- Sistema de Ajuda Detalhado ---
show_help() {
    echo "===================================================================="
    echo "       STACK-CTL - Gestão de Infraestrutura e Dados (Postgres)      "
    echo "===================================================================="
    echo "Uso: stack-ctl [comando] [opções]"
    echo ""
    echo "COMANDOS:"
    echo "  sync       Efetua o dump de PROD, limpa o ambiente de destino e restaura"
    echo "             totalmente (incluindo Globals, Extensões e Owners)."
    echo "  backup     Apenas gera os ficheiros .sql.gz de PROD na pasta centralizada"
    echo "             em ~/backups, sem alterar as stacks de dev/test."
    echo "  list       Exibe uma tabela com todas as bases em PROD, seus donos,"
    echo "             codificação e espaço em disco ocupado."
    echo "  terminate  Encerra todas as conexões ativas no ambiente de destino."
    echo "             Útil quando o banco está 'preso' por processos da aplicação."
    echo "  status     Verifica a saúde das stacks, compara versões do motor Postgres"
    echo "             e lista as extensões instaladas em ambos os lados."
    echo "  clean      Manutenção de disco: remove backups com mais de 7 dias."
    echo ""
    echo "OPÇÕES:"
    echo "  --project <nome>  Nome base do projeto Docker (padrão: $PROJECT)"
    echo "  --service <nome>  Nome do serviço no compose (padrão: $SERVICE)"
    echo "  --env     <nome>  Ambiente de destino (padrão: dev). Ex: test, stage"
    echo ""
    echo "EXEMPLOS:"
    echo "  stack-ctl sync --env test"
    echo "  stack-ctl list --project meu-projeto"
    echo "  stack-ctl terminate --service db-postgres"
    echo "===================================================================="
    exit 0
}

# --- Parser de Argumentos Nomeados ---
shift
while [[ "$#" -gt 0 ]]; do
    case $1 in
        --project) PROJECT="$2"; shift ;;
        --service) SERVICE="$2"; shift ;;
        --env)     TARGET_ENV="$2"; shift ;;
        -h|--help) show_help ;;
        *) echo "❌ Opção desconhecida: $1. Use --help para ver as opções."; exit 1 ;;
    esac
    shift
done

# --- Variáveis de Contexto e Caminhos ---
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
CURRENT_BACKUP_DIR="${BASE_BACKUP_DIR}/${PROJECT}/${TIMESTAMP}"
CMD_PROD="docker compose -p ${PROJECT}-prod exec -T ${SERVICE}"
CMD_TARGET="docker compose -p ${PROJECT}-${TARGET_ENV} exec -T ${SERVICE}"

# --- Verificação de Segurança de Escrita ---
check_stack_alive() {
    local stack_name=$1
    if ! docker compose -p "$stack_name" ps "$SERVICE" 2>/dev/null | grep -q "Up"; then
        echo "❌ Erro: Serviço '$SERVICE' na stack '$stack_name' não encontrado ou parado."
        exit 1
    fi
}

# --- Lógica Principal ---

case $COMMAND in
    list)
        check_stack_alive "${PROJECT}-prod"
        echo "📊 Bases de Dados em [${PROJECT}-prod]:"
        $CMD_PROD psql -U $DB_USER -c "\l+"
        ;;

    terminate)
        check_stack_alive "${PROJECT}-${TARGET_ENV}"
        echo "🔌 Encerrando conexões no ambiente: ${TARGET_ENV}..."
        $CMD_TARGET psql -U $DB_USER -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN (SELECT datname FROM pg_database WHERE datistemplate=false) AND pid <> pg_backend_pid();" > /dev/null 2>&1
        echo "✅ Ambiente limpo de conexões ativas."
        ;;

    status)
        echo "⚖️  Comparação de Ambientes:"
        echo "----------------------------------------------------------------"
        echo -n "Versão PROD:      "; $CMD_PROD psql -U $DB_USER -Atqc "SELECT version();" | cut -d',' -f1 || echo "Offline"
        echo -n "Versão $TARGET_ENV: "; $CMD_TARGET psql -U $DB_USER -Atqc "SELECT version();" | cut -d',' -f1 || echo "Offline"
        echo "----------------------------------------------------------------"
        ;;

    clean)
        echo "🧹 Removendo backups antigos em $BASE_BACKUP_DIR..."
        find "$BASE_BACKUP_DIR" -type d -mtime +7 -mindepth 2 -exec rm -rf {} +
        echo "✅ Limpeza concluída."
        ;;

    backup|sync)
        if [[ "$TARGET_ENV" == "prod" && "$COMMAND" == "sync" ]]; then
            echo "❌ ERRO: Você não pode usar 'sync' tendo 'prod' como destino."
            exit 1
        fi

        check_stack_alive "${PROJECT}-prod"
        [[ "$COMMAND" == "sync" ]] && check_stack_alive "${PROJECT}-${TARGET_ENV}"

        mkdir -p "$CURRENT_BACKUP_DIR"
        echo "🚀 Iniciando $COMMAND (PROD -> $TARGET_ENV)"

        # 1. Globals (Users/Roles)
        if [[ "$COMMAND" == "sync" ]]; then
            echo "👥 [1/4] Sincronizando Roles e Privilégios Globais..."
            $CMD_PROD pg_dumpall -U $DB_USER --globals-only --no-role-passwords | \
            $CMD_TARGET psql -U $DB_USER > /dev/null 2>&1
        fi

        # 2. Obter lista de bancos reais
        DBS=$($CMD_PROD psql -U $DB_USER -Atqc "SELECT datname FROM pg_database WHERE datistemplate=false AND datname!='postgres';")

        $CMD_PROD psql -U "${DB_USER}" -d postgres -c "ALTER DATABASE template1 REFRESH COLLATION VERSION;"
        $CMD_PROD psql -U "${DB_USER}" -d postgres -c "ALTER DATABASE postgres REFRESH COLLATION VERSION;"

        $CMD_TARGET psql -U "${DB_USER}" -d postgres -c "ALTER DATABASE template1 REFRESH COLLATION VERSION;"
        $CMD_TARGET psql -U "${DB_USER}" -d postgres -c "ALTER DATABASE postgres REFRESH COLLATION VERSION;"

        for DB in $DBS; do
            echo "------------------------------------------------"
            echo "📦 Processando base: [$DB]"

            $CMD_PROD psql -U "${DB_USER}" -d postgres -c "ALTER DATABASE ${DB} REFRESH COLLATION VERSION;"
            $CMD_TARGET psql -U "${DB_USER}" -d postgres -c "ALTER DATABASE ${DB} REFRESH COLLATION VERSION;"



            # Coleta de Metadados ANTES do dump
            OWNER=$($CMD_PROD psql -U $DB_USER -Atqc "SELECT pg_catalog.pg_get_userbyid(datdba) FROM pg_database WHERE datname='$DB';")
            EXT_DATA=$($CMD_PROD psql -U $DB_USER -d $DB -Atqc "SELECT extname || '|' || nspname FROM pg_extension e JOIN pg_namespace n ON e.extnamespace = n.oid WHERE extname != 'plpgsql';")

            # Execução do Dump
            FILE_PATH="${CURRENT_BACKUP_DIR}/${DB}.sql.gz"
            echo "   📥 Gerando dump comprimido..."
            $CMD_PROD pg_dump -U "$OWNER" -cO --if-exists "$DB" | gzip > "$FILE_PATH"

            if [[ "$COMMAND" == "sync" ]]; then
                # 3. Limpeza total do destino
                echo "   🗑️  Eliminando base antiga e encerrando conexões..."
                $CMD_TARGET psql -U $DB_USER -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='$DB' AND pid<>pg_backend_pid();" > /dev/null 2>&1
                $CMD_TARGET dropdb -U $DB_USER --if-exists "$DB"

                # 4. Recriação com integridade
                echo "   🛠️  Recriando base (Owner: $OWNER)..."
                $CMD_TARGET psql -U $DB_USER -d postgres -c "CREATE DATABASE $DB with OWNER $OWNER;"
                if [ $? -ne 0 ]; then
                    echo "❌ ERRO CRÍTICO: Falha ao criar a base de dados $DB."
                    exit 1
                fi

                $CMD_TARGET psql -U $DB_USER -d postgres -c "ALTER USER $OWNER SUPERUSER;"

                if [ ! -z "$EXT_DATA" ]; then
                    echo "   🧩 Restaurando Extensões e Schemas..."
                    for LINE in $EXT_DATA; do
                        EXT_NAME=$(echo $LINE | cut -d'|' -f1); EXT_SCHEMA=$(echo $LINE | cut -d'|' -f2)
                        $CMD_TARGET psql -U "$OWNER" -d "$DB" -c "CREATE SCHEMA IF NOT EXISTS $EXT_SCHEMA AUTHORIZATION $OWNER;" > /dev/null 2>&1
                        $CMD_TARGET psql -U "$OWNER" -d "$DB" -c "CREATE EXTENSION IF NOT EXISTS \"$EXT_NAME\" SCHEMA $EXT_SCHEMA;" > /dev/null 2>&1
                    done
                fi

                echo "   📤 Importando dados..."
                gunzip -c "$FILE_PATH" | $CMD_TARGET psql -U "$OWNER" -d "$DB" > /dev/null

                $CMD_TARGET psql -U $DB_USER -d postgres -c "ALTER USER $OWNER NOSUPERUSER;"
                echo "   ✅ Sincronização concluída com sucesso."
            fi
        done
        echo "------------------------------------------------"
        echo "🏁 Operação Finalizada. Local: $CURRENT_BACKUP_DIR"
        ;;

    *)
        show_help
        ;;
esac