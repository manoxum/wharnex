#!/bin/bash

echo "Buscando branches atualizadas do servidor..."
git fetch origin --prune > /dev/null 2>&1

# 1. Lista as branches remotas limpando o prefixo origin/
mapfile -t BRANCHES < <(git branch -r | grep -v " -> " | sed 's/^[[:space:]]*origin\///')

if [ ${#BRANCHES[@]} -eq 0 ]; then
    echo "Erro: Nenhuma branch encontrada no servidor 'origin'."
    exit 1
fi

echo "------------------------------------------"
echo "Selecione a branch para o repositório PAI:"
echo "------------------------------------------"

PS3="Escolha o número: "
select opt in "${BRANCHES[@]}" "Sair"; do
    if [ "$opt" == "Sair" ]; then
        exit 0
    elif [ -n "$opt" ]; then
        TARGET_BRANCH=$opt
        PREFIX=$(echo "$TARGET_BRANCH" | cut -d'-' -f1)
        break
    else
        echo "Opção inválida."
    fi
done

# Variável para acumular o relatório
REPORT="Relatório de Sincronização ($(date '+%Y-%m-%d %H:%M:%S'))\n"
REPORT+="==========================================\n"

echo -e "\n--- Iniciando sincronização: $TARGET_BRANCH ---\n"

# 2. Atualiza o repositório principal
echo "Ajustando repositório principal..."
git checkout -B "$TARGET_BRANCH" "origin/$TARGET_BRANCH" > /dev/null 2>&1
git reset --hard "origin/$TARGET_BRANCH" > /dev/null 2>&1
REPORT+="[PAI] -> $TARGET_BRANCH\n"

# 3. Sincroniza submódulos inicial
echo "Sincronizando submódulos (recursivo)..."
git submodule update --init --recursive > /dev/null 2>&1

# 4. Alinha branches nos submódulos com a lógica de fallback
# Usamos um loop while para capturar o que acontece dentro do foreach
while read -r line; do
    REPORT+="$line\n"
done < <(git submodule foreach --recursive "
    git fetch origin > /dev/null 2>&1;

    if git rev-parse --verify origin/$TARGET_BRANCH > /dev/null 2>&1; then
        SELECTED='origin/$TARGET_BRANCH';
        TYPE='[EXATO]';
    elif [ \"$PREFIX\" != \"$TARGET_BRANCH\" ] && git branch -r | grep -q \"origin/$PREFIX\"; then
        MATCH=\$(git branch -r | grep -E \"origin/$PREFIX(\$|/)\" | head -n 1 | sed 's/^[[:space:]]*//');
        SELECTED=\$MATCH;
        TYPE='[PREFIXO]';
    else
        SELECTED='origin/main';
        TYPE='[FALLBACK]';
    fi

    FINAL_BRANCH=\$(echo \$SELECTED | sed 's/origin\///');
    git checkout -B \$FINAL_BRANCH \$SELECTED > /dev/null 2>&1;
    git reset --hard \$SELECTED > /dev/null 2>&1;

    # Exibe para o relatório (o grep remove o prefixo 'Entering...')
    echo \"\$name -> \$FINAL_BRANCH \$TYPE\"
" | grep " -> ")

# 5. Exibição do Relatório Final
echo -e "\n\n"
echo -e "$REPORT"
echo "=========================================="
echo "Sincronização Finalizada!"

