#!/usr/bin/env bash
# Empacota dist/<plataforma> e, só com PUBLISH=1, publica como GitHub Release.
# O repositório de releases é o próprio manoxum/wharnex; a tag usa o prefixo do projeto (wharnex-desk-v<versão>),
# por isso não colide com as outras tags do repositório e o atualizador só vê estas.
# Convenção (lida pelo atualizador do launcher): tag <projeto>-v<versão>; assets
# <projeto>-<versão>-<so>-<arq>.<zip|tar.gz> + SHA256SUMS. Windows e Linux partilham a release: a segunda
# plataforma acrescenta o seu asset (e a sua linha no SHA256SUMS) sem tocar nos existentes.
#   PLATFORM         windows-amd64 | linux-amd64 (omissão: windows-amd64)
#   OUT              pasta construída (omissão dist/win32 ou dist/linux)
#   RELEASE_REPO     repositório de releases (omissão manoxum/wharnex)
#   RELEASE_PROJECT  nome do projeto na tag (omissão wharnex-desk)
#   PUBLISH=1        publica (requer gh autenticado com escrita). Sem isto só gera dist/release/
#   GPG_KEY          (opcional) assina o SHA256SUMS → SHA256SUMS.asc
set -euo pipefail
cd "$(dirname "$0")/.."
PLATFORM=${PLATFORM:-windows-amd64}
case "$PLATFORM" in
  windows-*) EXT=zip; MAIN=wharnex-desk.exe; OUT=${OUT:-dist/win32} ;;
  linux-*)   EXT=tar.gz; MAIN=wharnex-desk; OUT=${OUT:-dist/linux} ;;
  *) echo "PLATFORM desconhecida: $PLATFORM" >&2; exit 1 ;;
esac
PROJECT=${RELEASE_PROJECT:-wharnex-desk}
REPO=${RELEASE_REPO:-manoxum/wharnex}
VER=$(tr -d ' \r\n' < ../VERSION); VER=${VER#v}
[ -n "$VER" ] || { echo "VERSION vazio" >&2; exit 1; }
TAG="$PROJECT-v$VER"
ASSET="$PROJECT-$VER-$PLATFORM.$EXT"
REL=dist/release; mkdir -p "$REL"; rm -f "$REL/$ASSET"

# version.json: lido pelo launcher para saber projeto/versão/repositório de atualizações
printf '{"project":"%s","version":"%s","repo":"%s"}\n' "$PROJECT" "$VER" "$REPO" > "$OUT/version.json"

# Só o que o atualizador pode substituir (nunca dados, dependências nem segredos: vivem em Data, fora da pasta da app)
INCLUDE=(bin "$MAIN" version.json VERSION config/supervisor.template.json config/deps.json)
[ -f "$OUT/config/wharnex-desk-codesign.cer" ] && INCLUDE+=(config/wharnex-desk-codesign.cer)
for d in web desktop installer; do [ -e "$OUT/$d" ] && INCLUDE+=("$d"); done
if [ "$EXT" = tar.gz ]; then
  tar --owner=0 --group=0 --numeric-owner -C "$OUT" -czf "$REL/$ASSET" "${INCLUDE[@]}"
elif command -v zip >/dev/null; then
  (cd "$OUT" && zip -qr "../../$REL/$ASSET" "${INCLUDE[@]}")
else
  python3 - "$OUT" "$REL/$ASSET" "${INCLUDE[@]}" <<'PY'
import os, sys, zipfile
root, dst, *items = sys.argv[1:]
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as z:
    for it in items:
        p = os.path.join(root, it)
        if os.path.isdir(p):
            for d, _, fs in os.walk(p):
                for f in fs:
                    fp = os.path.join(d, f); z.write(fp, os.path.relpath(fp, root).replace(os.sep, "/"))
        else:
            z.write(p, it)
PY
fi
# SHA256SUMS acumula as plataformas (uma linha por asset)
touch "$REL/SHA256SUMS"
grep -v " $ASSET\$" "$REL/SHA256SUMS" > "$REL/SHA256SUMS.new" || true
(cd "$REL" && sha256sum "$ASSET") >> "$REL/SHA256SUMS.new"; mv "$REL/SHA256SUMS.new" "$REL/SHA256SUMS"
echo "Pacote: $REL/$ASSET"; cat "$REL/SHA256SUMS"
if [ -n "${GPG_KEY:-}" ]; then gpg --batch --yes --local-user "$GPG_KEY" --armor --detach-sign -o "$REL/SHA256SUMS.asc" "$REL/SHA256SUMS"; fi

if [ -z "${PUBLISH:-}" ]; then echo "PUBLISH não definido: release NÃO publicada."; exit 0; fi
command -v gh >/dev/null || { echo "gh (GitHub CLI) em falta." >&2; exit 1; }
gh api "repos/$REPO" >/dev/null 2>&1 || { echo "Repositório de releases '$REPO' não existe ou sem acesso." >&2; exit 1; }
# Release atómica e retomável: rascunho → upload (com repetição) → conferência → publicar. Uma release já publicada
# recebe só o asset da nova plataforma; nunca se sobrescreve um asset existente.
if gh release view "$TAG" --repo "$REPO" >/dev/null 2>&1; then
  if [ "$(gh release view "$TAG" --repo "$REPO" --json isDraft --jq .isDraft)" = true ]; then
    echo "Rascunho anterior de $TAG encontrado; a retomar."
  else
    if gh release view "$TAG" --repo "$REPO" --json assets --jq '.assets[].name' | grep -qx "$ASSET"; then
      echo "O asset $ASSET já existe em $TAG; aumente o VERSION (não se sobrescrevem assets)." >&2; exit 1
    fi
  fi
else
  gh release create "$TAG" --repo "$REPO" --draft --title "$PROJECT $VER" --notes "Wharnex Desk $VER (build nativo, sem Docker). sha256 em SHA256SUMS."
fi
for attempt in 1 2 3; do
  if gh release upload "$TAG" "$REL/$ASSET" "$REL/SHA256SUMS" --repo "$REPO" --clobber; then ok=1; break; fi
  echo "Envio falhou (tentativa $attempt/3); a repetir…" >&2; sleep $((attempt * 5))
done
[ -n "${ok:-}" ] || { echo "Envio falhou; a release $TAG ficou em rascunho." >&2; exit 1; }
gh release view "$TAG" --repo "$REPO" --json assets --jq ".assets[].name" | grep -qx "$ASSET" || { echo "Asset $ASSET em falta; não publicado." >&2; exit 1; }
gh release edit "$TAG" --repo "$REPO" --draft=false --latest=false
echo "Publicado: $TAG em $REPO"
