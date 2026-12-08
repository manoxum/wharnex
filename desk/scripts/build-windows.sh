#!/usr/bin/env bash
# Gera a distribuição nativa Windows/amd64 (sem Docker) em dist/win32/ e o pacote dist/release/*.zip.
# Corre em Linux/macOS/WSL/Git Bash (cross-compila os binários Go).
#   SKIP_DESKTOP=1  não empacota o Electron      SKIP_WEB=1  não constrói os frontends
#   SIGN=off        não assina (ver sign-windows.sh)
#   A versão vem de ../VERSION (raiz do repositório). Saída em desk/dist/ (não toca no dist/ de produção da raiz).
# O pacote nunca é publicado aqui (ver release.sh, PUBLISH=1).
set -euo pipefail
cd "$(dirname "$0")/.."   # desk/
. scripts/lib.sh
read_version
OUT=dist/win32; rm -rf "$OUT"; mkdir -p "$OUT"
build_go windows amd64 "$OUT" ".exe"
# Metadados Windows (versão/manifest) nos executáveis próprios; sem -s -w (símbolos retirados aumentam falsos positivos)
./scripts/winres.sh supervisor "Wharnex Desk Supervisor" wharnex-supervisor.exe "$VER"
./scripts/winres.sh launcher   "Wharnex Desk"            wharnex-desk.exe       "$VER"
(cd supervisor && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false -o "../$OUT/bin/wharnex-supervisor.exe" .)
# launcher: subsistema GUI (sem janela de consola)
(cd launcher && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false -ldflags="-H=windowsgui -X main.version=$VER" -o "../$OUT/wharnex-desk.exe" .)
[ -n "${SKIP_WEB:-}" ] || build_web "$OUT"
build_config "$OUT"
if [ -z "${SKIP_DESKTOP:-}" ]; then
  # signAndEditExecutable=false evita exigir wine em Linux (sem ícone/versão embutidos no .exe do Electron)
  (cd desktop-shell && (npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npm run pack:win) \
    || { echo "Falha ao empacotar o desktop (use SKIP_DESKTOP=1 para saltar)." >&2; exit 1; }
  rm -rf "$OUT/desktop" && cp -r desktop-shell/dist/win-unpacked "$OUT/desktop"
fi
./scripts/sign-windows.sh "$OUT"
# Auditoria anti falsos positivos (versão, manifest, sem empacotadores, assinatura); VERIFY=off salta
[ "${VERIFY:-on}" = off ] || python3 -I ./scripts/verify-windows.py "$OUT"
mkdir -p "$OUT/installer"; cp installer/install.ps1 installer/wharnex-desk.iss "$OUT/installer/"
echo "Distribuição em $OUT"
PLATFORM=windows-amd64 ./scripts/release.sh
