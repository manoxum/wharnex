# Fingerprint contracts shared by the compiled-artifact cache.
hash_tree() {
  dir=$1
  [ -d "$dir" ] || return 0
  (
    cd "$dir"
    find . -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum
  )
}

hash_named_files() {
  base=$1
  shift
  for file in "$@"; do
    if [ -f "$base/$file" ]; then
      (cd "$base" && sha256sum "$file")
    fi
  done
}

backend_fingerprint() {
  service="$ROOT/services/backend"
  {
    go version
    printf 'GOOS=%s\n' "$(go env GOOS)"
    printf 'GOARCH=%s\n' "$(go env GOARCH)"
    printf 'GOFLAGS=%s\n' "$(go env GOFLAGS)"
    printf 'CGO_ENABLED=0\n'
    hash_named_files "$service" go.mod go.sum
    (
      cd "$service"
      find . -type f -name '*.go' -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum
    )
  } | hash_stream
}

frontend_fingerprint() {
  service="$ROOT/services/frontend"
  {
    node --version
    npm --version
    printf 'NODE_ENV=%s\n' "${NODE_ENV:-}"
    env | LC_ALL=C sort | grep '^VITE_' || true
    hash_named_files "$service" \
      package.json package-lock.json .npmrc index.html vite.config.ts playwright.config.ts \
      tsconfig.json tsconfig.app.json tsconfig.node.json \
      .env .env.local .env.production .env.production.local
    printf '[src]\n'
    hash_tree "$service/src"
    printf '[public]\n'
    hash_tree "$service/public"
    printf '[shared-appearance]\n'
    hash_tree "$ROOT/services/shared/appearance"
  } | hash_stream
}

webapp_fingerprint() {
  service="$ROOT/services/webapp"
  {
    node --version
    npm --version
    printf 'NODE_ENV=%s\n' "${NODE_ENV:-}"
    hash_named_files "$service" package.json package-lock.json index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json
    printf '[src]\n'
    hash_tree "$service/src"
  } | hash_stream
}

# Desktop inputs are recursive: main.mjs is only the composition root, and
# every domain it loads lives in a subdirectory. Extra find predicates (for
# example -newer) are applied to the selected files.
desktop_input_files() {
  find . -path ./node_modules -prune -o -type f \
    \( -name '*.mjs' -o -name '*.cjs' -o -name '*.js' -o -name '*.json' -o -name '.npmrc' \) "$@"
}

desktop_fingerprint() {
  service="$ROOT/services/desktop"
  {
    node --version
    npm --version
    (cd "$service" && desktop_input_files -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum)
    hash_tree "$ROOT/services/shared/appearance"
  } | hash_stream
}

has_newer_inputs() {
  component=$1
  baseline=$2
  case "$component" in
    backend)
      service="$ROOT/services/backend"
      for file in go.mod go.sum; do
        if [ -f "$service/$file" ] && [ "$service/$file" -nt "$baseline" ]; then return 0; fi
      done
      find "$service" -type f -name '*.go' -newer "$baseline" -print -quit | grep -q .
      ;;
    frontend)
      service="$ROOT/services/frontend"
      for file in package.json package-lock.json .npmrc index.html vite.config.ts playwright.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json .env .env.local .env.production .env.production.local; do
        if [ -f "$service/$file" ] && [ "$service/$file" -nt "$baseline" ]; then return 0; fi
      done
      if shared_inputs_newer "$baseline"; then return 0; fi
      for dir in src public; do
        if [ -d "$service/$dir" ] && find "$service/$dir" -type f -newer "$baseline" -print -quit | grep -q .; then return 0; fi
      done
      return 1
      ;;
    webapp)
      service="$ROOT/services/webapp"
      for file in package.json package-lock.json index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json; do
        if [ -f "$service/$file" ] && [ "$service/$file" -nt "$baseline" ]; then return 0; fi
      done
      if [ -d "$service/src" ] && find "$service/src" -type f -newer "$baseline" -print -quit | grep -q .; then return 0; fi
      return 1
      ;;
    desktop)
      if shared_inputs_newer "$baseline"; then return 0; fi
      (cd "$ROOT/services/desktop" && desktop_input_files -newer "$baseline" -print -quit) | grep -q .
      ;;
    *) return 0 ;;
  esac
}

shared_inputs_newer() {
  [ -d "$ROOT/services/shared/appearance" ] &&
    find "$ROOT/services/shared/appearance" -type f -newer "$1" -print -quit | grep -q .
}
