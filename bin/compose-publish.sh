#!/bin/bash

# Caminho base do script (para garantir execução correta a partir de qualquer lugar)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Todos os argumentos
ARGS=("$@")
LAST_ARG="${ARGS[-1]}"
TIME_RE='^\*[0-9]+[smh]$'

# Verifica se o último argumento é um delay
if [[ "$LAST_ARG" =~ $TIME_RE ]]; then
  DELAY_ARG="$LAST_ARG"
  unset 'ARGS[-1]'  # Remove o delay da lista de serviços
else
  DELAY_ARG=""
fi

# Argumentos de serviço (podem ser vazios)
SERVICES=("${ARGS[@]}")

# Etapa 1: Build inicial
echo "🔧 Iniciando processo de build para: ${SERVICES[*]:-(todos os serviços)}"
"${SCRIPT_DIR}/compose-build.sh" "${SERVICES[@]}"
if [[ $? -ne 0 ]]; then
  echo "❌ Build falhou. Cancelando deploy."
  exit 1
fi

# Etapa 2: Push inicial
echo "📦 Iniciando processo de push para: ${SERVICES[*]:-(todos os serviços)}"
"${SCRIPT_DIR}/compose-push.sh" "${SERVICES[@]}"
if [[ $? -ne 0 ]]; then
  echo "❌ Push falhou."
  exit 1
fi

# Etapa 3: Delay + build & push completo
if [[ -n "$DELAY_ARG" ]]; then
  VALUE=$(echo "$DELAY_ARG" | grep -o '[0-9]\+')
  UNIT=$(echo "$DELAY_ARG" | grep -o '[smh]$')

  case "$UNIT" in
    s) SLEEP_SECONDS=$((VALUE)) ;;
    m) SLEEP_SECONDS=$((VALUE * 60)) ;;
    h) SLEEP_SECONDS=$((VALUE * 3600)) ;;
    *) echo "❌ Unidade de tempo inválida em $DELAY_ARG"; exit 1 ;;
  esac

  echo "⏳ Aguardando $SLEEP_SECONDS segundos antes de reexecutar build/push completo..."
  sleep "$SLEEP_SECONDS"

  echo "🔁 Reexecutando build de todos os serviços..."
  "${SCRIPT_DIR}/compose-build.sh"
  if [[ $? -ne 0 ]]; then
    echo "❌ Build completo falhou após o delay."
    exit 1
  fi

  echo "🔁 Reexecutando push de todos os serviços..."
  "${SCRIPT_DIR}/compose-push.sh"
  if [[ $? -ne 0 ]]; then
    echo "❌ Push completo falhou após o delay."
    exit 1
  fi
fi

echo "✅ Deploy concluído com sucesso!"
