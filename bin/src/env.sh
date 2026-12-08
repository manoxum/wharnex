if [ -f DOCKERHUB ]; then
  DOCKERHUB=$(cat DOCKERHUB)
  export DOCKERHUB
fi;


# --- Nova funcionalidade: Detectar stage pelo branch do repositório ---
if git rev-parse --is-inside-work-tree > /dev/null 2>&1; then
  STAGE=$(git rev-parse --abbrev-ref HEAD)
  export STAGE
  echo "STAGE: ${STAGE}"
else
  echo "Aviso: Diretório não é um repositório Git. STAGE não definido."
fi
# ---------------------------------------------------------

echo "Selecionando o env adequado para ambiente"
if [ $# -gt 0 ] && [ -f "$1" ]; then
    USING_ENV=$1
    echo "Carregando $1"
else
  # Detectar current_stage do promote.yml
  current_stage=""
  if [ -f "promote.yml" ]; then
      current_stage=$(grep "^current_stage:" promote.yml 2>/dev/null | cut -d: -f2 | xargs)
  fi

  # Prioridade: .env.<current_stage>, depois os padrões
  env_candidates=()
  if [ -n "$current_stage" ]; then
      env_candidates+=(".env.${current_stage}")
  fi
  env_candidates+=(".env.prod" ".env.test" ".env.dev" ".env.local" "stack.env" ".env" ".env.example")

  for env_file in "${env_candidates[@]}"; do
      if [ -f "$env_file" ]; then
          USING_ENV=$env_file
          echo "Carregando $env_file"
          break
      fi
  done
fi
export USING_ENV


if [ -n "$USING_ENV" ]; then
  # Desabilitar history expansion temporariamente para evitar problemas com ! em senhas
  set +o histexpand
  set -o allexport
  source "$USING_ENV"
  set +o allexport
  set -o histexpand
else
  echo "Nenhum arquivo de ambiente encontrado!"
fi

# VERSION file always takes precedence over .env
if [ -f VERSION ]; then
  VERSION=$(cat VERSION)
  export VERSION
fi;

# PROJECT from promote.yml takes precedence over .env
if [ -f "promote.yml" ]; then
  project_from_yml=$(grep "^project:" promote.yml 2>/dev/null | cut -d: -f2 | xargs)
  if [ -n "$project_from_yml" ]; then
    PROJECT="$project_from_yml"
    export PROJECT
  fi
fi;

echo "COMPOSE PROJECT VERSION: ${VERSION}"
