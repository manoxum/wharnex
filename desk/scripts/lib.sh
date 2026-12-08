#!/usr/bin/env bash
# Funções partilhadas por build-linux.sh e build-windows.sh (não executar diretamente).
# Layout: DESK_DIR = <repo>/desk (cwd dos scripts), REPO_DIR = <repo> (raiz do Wharnex: services/, VERSION).
DESK_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
REPO_DIR=$(cd "$DESK_DIR/.." && pwd)

# Lê VERSION (sem "v") para $VER
read_version() { VER=$(tr -d ' \r\n' < "$REPO_DIR/VERSION"); VER=${VER#v}; [ -n "$VER" ] || { echo "VERSION (raiz do repositório) vazio" >&2; exit 1; }; }

# build_go <GOOS> <GOARCH> <pasta-de-saída> <sufixo-exe> : backend, tunnel, supervisor (sem launcher)
build_go() {
  local os=$1 arch=$2 out=$3 x=$4
  mkdir -p "$out/bin"; out=$(cd "$out" && pwd)
  # Compila diretamente a partir de services/backend do próprio repositório (sem cópias)
  ( export GOOS=$os GOARCH=$arch CGO_ENABLED=0
    cd "$REPO_DIR/services/backend"
    go build -trimpath -buildvcs=false -tags timetzdata -o "$out/bin/wharnex-backend$x" ./cmd/harness
    go build -trimpath -buildvcs=false -tags timetzdata -o "$out/bin/wharnex-tunnel$x" ./cmd/tunnel )
}

# build_web <pasta-de-saída> : frontend e webapp (Vite) → web/frontend, web/webapp
build_web() {
  local out=$1
  mkdir -p "$out/web"; out=$(cd "$out" && pwd)
  # Vite escreve em services/<w>/dist; para não tocar no dist de produção usa-se um outDir próprio em dist/web-build
  for w in frontend webapp; do
    local build="$DESK_DIR/dist/web-build/$w"; rm -rf "$build"
    ( cd "$REPO_DIR/services/$w" && { [ -d node_modules ] || npm ci --no-audit --no-fund --progress=false; }
      if [ "$w" = frontend ]; then
        # API na mesma origem (o gateway faz o proxy de /api); sem URL embebido
        VITE_API_URL= VITE_WHARNEX_DEVELOPMENT_MODE=false npx vite build --outDir "$build" --emptyOutDir
      else
        npx vite build --outDir "$build" --emptyOutDir
      fi )
    rm -rf "$out/web/$w"; cp -r "$build" "$out/web/$w"
  done
}

# build_config <pasta-de-saída>
build_config() {
  local out=$1
  mkdir -p "$out/config"
  cp "$DESK_DIR/config/supervisor.template.json" "$DESK_DIR/config/deps.json" "$out/config/"
  cp "$REPO_DIR/VERSION" "$out/VERSION"   # lido pelo backend (WHARNESS_ROOT/VERSION)
}
