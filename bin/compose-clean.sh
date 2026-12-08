cd $(dirname "$0")/..

# Selecionar o melhor env para o ambiente
source bin/src/env.sh

# Função de confirmação com N como padrão
confirm() {
    while true; do
        read -p "$1 (y/N): " yn
        yn="${yn:-N}"  # Define 'N' como resposta padrão
        case $yn in
            [Yy]* ) return 0;;  # Aceita
            [Nn]* ) return 1;;  # Rejeita
            * ) echo "Por favor, responda com y ou N.";;
        esac
    done
}


volumes=(
  "${SERVICE:-srv-mef}-postgres-storage" \
  "${SERVICE:-srv-mef}-pgadmin-storage" \
  "${SERVICE:-srv-mef}-strap-app-${VERSION:-v1.0.0}"
)

# Verifica cada variável da lista
for next_volume in "${volumes[@]}"; do
  echo "Removendo o volume de ${next_volume}"
  if confirm "Você tem certeza que deseja remover o volume ${next_volume} ?"; then
      sudo VERSION="${VERSION:-v1.0.0}" docker volume rm "${next_volume}"
  else
      sudo VERSION="${VERSION:-v1.0.0}" "Volume ${next_volume} foi mantido."
  fi
done


echo "Removendo os backups gerados"
if confirm "Você tem certeza que deseja remover os backups?"; then
    sudo rm -rf ./volumes/backups
else
    echo "Operação cancelada."
fi

echo "Removendo as configurações do exports"
if confirm "Você tem certeza que deseja remover as configurações do exports?"; then
    sudo rm -rf ./volumes/exports
else
    echo "Operação cancelada."
fi
