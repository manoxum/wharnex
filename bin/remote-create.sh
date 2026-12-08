#!/bin/bash

# Verifica se o nome da branch alvo foi passado
if [ -z "$1" ]; then
    echo "Erro: Forneça o nome da branch. Ex: ./create_branch.sh feature-nova"
    exit 1
fi

NEW_BRANCH=$1
REPORT="Relatório de Gestão de Branch ($(date '+%Y-%m-%d %H:%M:%S'))\n"
REPORT+="Alvo: $NEW_BRANCH\n"
REPORT+="==========================================\n"

echo -e "--- Processando Branch: $NEW_BRANCH ---\n"

# 1. Processamento do Repositório PAI
CURRENT_BASE_PAI=$(git rev-parse --abbrev-ref HEAD)

if git rev-parse --verify "$NEW_BRANCH" >/dev/null 2>&1 || \
   git rev-parse --verify "origin/$NEW_BRANCH" >/dev/null 2>&1; then

    # Já existe: Muda e sincroniza
    git checkout "$NEW_BRANCH" >/dev/null 2>&1 || git checkout -b "$NEW_BRANCH" "origin/$NEW_BRANCH" >/dev/null 2>&1
    git pull origin "$NEW_BRANCH" >/dev/null 2>&1
    STATUS_PAI="[MUDOU]"
else
    # Não existe: Cria a partir da base atual
    git checkout -b "$NEW_BRANCH" >/dev/null 2>&1
    git push -u origin "$NEW_BRANCH" >/dev/null 2>&1
    STATUS_PAI="[NOVA]"
fi

RES_PAI="[PAI] ($CURRENT_BASE_PAI) -> $NEW_BRANCH $STATUS_PAI"
REPORT+="$RES_PAI\n"
echo "Principal: $RES_PAI"

# 2. Processamento dos Submódulos
echo "Processando submódulos..."

while read -r line; do
    REPORT+="$line\n"
done < <(git submodule foreach --recursive "
    # Captura a branch onde o submódulo estava antes da alteração
    BASE_BRANCH=\$(git rev-parse --abbrev-ref HEAD)

    # Verifica existência
    if git rev-parse --verify \"$NEW_BRANCH\" >/dev/null 2>&1 || \
       git rev-parse --verify \"origin/$NEW_BRANCH\" >/dev/null 2>&1; then

        # Já existe: Muda e sincroniza
        git checkout \"$NEW_BRANCH\" >/dev/null 2>&1 || git checkout -b \"$NEW_BRANCH\" \"origin/$NEW_BRANCH\" >/dev/null 2>&1
        git pull origin \"$NEW_BRANCH\" >/dev/null 2>&1
        STATUS='[MUDOU]'
    else
        # Não existe: Cria e faz push
        git checkout -b \"$NEW_BRANCH\" >/dev/null 2>&1
        git push -u origin \"$NEW_BRANCH\" >/dev/null 2>&1
        STATUS='[NOVA]'
    fi

    echo \"\$name (\$BASE_BRANCH) -> $NEW_BRANCH \$STATUS\"
" | grep " -> ")

# 3. Exibição do Relatório Final
echo -e "\n\n"
echo -e "$REPORT"
echo "=========================================="
echo "Operação Finalizada!"