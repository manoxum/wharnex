#!/bin/sh

INPUT_FILE="configs/services.conf"
OUTPUT_FILE="configs/docker-compose-${APP_MODE:-dev}-bind.yml"

if [ -f "$INPUT_FILE" ]; then
  echo "services:" > "$OUTPUT_FILE"  # A primeira linha com a chave `services`
  echo "" >> "$OUTPUT_FILE"
  echo "" >> "$OUTPUT_FILE"
  echo "" >> "$OUTPUT_FILE"

  VALID_PORT_REGEX='^[0-9]+:[0-9]+$'
  SERVICE_HAS_PORTS=false
  SERVICES_FOUND=false


  while IFS= read -r line; do
      # Ignora linhas vazias ou comentadas
      [ -z "$line" ] || echo "$line" | grep -qE "^#" && continue

      # Expande variáveis e comandos embutidos
      line=$(eval echo "$line")

      # Se for uma seção (ex: [postgres.divida.srv])
      if echo "$line" | grep -qE "^\[.*\]$"; then
          # Se a seção anterior não tinha portas válidas, remove a última linha adicionada
          if [ "$SERVICE_HAS_PORTS" = false ]; then
              sed -i '$d' "$OUTPUT_FILE"
          fi
          SERVICE_NAME=$(echo "$line" | tr -d '[]')
          echo "  $SERVICE_NAME:" >> "$OUTPUT_FILE"  # O serviço é inserido aqui


          SERVICE_HAS_PORTS=false
      fi

      # Se for uma configuração de portas (ex: ports = 80:5432)
      if echo "$line" | grep -qE "^ports *= *"; then
          PORTS=$(echo "$line" | cut -d'=' -f2 | tr -d ' ' | tr ',' '\n')
          VALID_PORTS=()
          for PORT_MAP in $PORTS; do
              if echo "$PORT_MAP" | grep -qE "$VALID_PORT_REGEX"; then
                  VALID_PORTS+=("$PORT_MAP")
              fi
          done

          if [ ${#VALID_PORTS[@]} -gt 0 ]; then
              echo "    ports:" >> "$OUTPUT_FILE"  # A chave de portas precisa estar indentada
              for PORT in "${VALID_PORTS[@]}"; do
                  echo "      - \"$PORT\"" >> "$OUTPUT_FILE"  # Cada porta deve ser indentada
              done
              SERVICE_HAS_PORTS=true
          fi

          # Se encontrou um serviço válido, marca que há serviços
          if [ "$SERVICE_HAS_PORTS" = true ]; then
              SERVICES_FOUND=true
          fi
      fi

  done < "$INPUT_FILE"

  # Se a última seção não tinha portas válidas, remove a última linha adicionada
  if [ "$SERVICE_HAS_PORTS" = false ]; then
      sed -i '$d' "$OUTPUT_FILE"
  fi

  # Se nenhum serviço com portas válidas foi encontrado, não cria o arquivo
  if [ "$SERVICES_FOUND" = false ]; then
      echo "Nenhum serviço válido encontrado com portas, arquivo não será gerado."
      echo "" > "$OUTPUT_FILE"
  fi


else
    echo "Arquivo de configuração '$INPUT_FILE' não encontrado. Saindo..."
fi
