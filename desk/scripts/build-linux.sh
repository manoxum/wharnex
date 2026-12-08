#!/usr/bin/env bash
# Gera a distribuição nativa Linux/amd64 (sem Docker) em dist/linux/ e o pacote dist/release/*.tar.gz.
#   SKIP_DESKTOP=1  não empacota o Electron      SKIP_WEB=1  não constrói os frontends
#   A versão vem de ../VERSION (raiz do repositório). Saída em desk/dist/ (não toca no dist/ de produção da raiz).
# O pacote nunca é publicado aqui (ver release.sh, PUBLISH=1).
set -euo pipefail
cd "$(dirname "$0")/.."   # desk/
. scripts/lib.sh
read_version
OUT=dist/linux; rm -rf "$OUT"; mkdir -p "$OUT"
build_go linux amd64 "$OUT" ""
(cd supervisor && GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false -o "../$OUT/bin/wharnex-supervisor" .)
(cd launcher && GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false -ldflags="-X main.version=$VER" -o "../$OUT/wharnex-desk" .)
(cd uninstaller && GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false -o "../$OUT/wharnex-uninstall" .)
[ -n "${SKIP_WEB:-}" ] || build_web "$OUT"
build_config "$OUT"
if [ -z "${SKIP_DESKTOP:-}" ]; then
  (cd desktop-shell && (npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npm run pack:linux) \
    || { echo "Falha ao empacotar o desktop (use SKIP_DESKTOP=1 para saltar)." >&2; exit 1; }
  rm -rf "$OUT/desktop" && cp -r desktop-shell/dist/linux-unpacked "$OUT/desktop"
fi
# O pacote serve também de instalação inicial
mkdir -p "$OUT/installer"
cp installer/install.sh installer/wharnex-desk.desktop installer/wharnex-desk.svg installer/wharnex-desk.service "$OUT/installer/"; chmod +x "$OUT/installer/install.sh"
echo "Distribuição em $OUT"
PLATFORM=linux-amd64 ./scripts/release.sh
