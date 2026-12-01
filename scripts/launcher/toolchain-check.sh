#!/usr/bin/env sh
set -eu

ROOT=${WHARNESS_ROOT:-$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)}
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT HUP INT TERM
repo="$fixture/repo"
toolchain="$fixture/operator's tools"
mkdir -p "$repo/services/frontend/public" "$repo/scripts" "$toolchain"
cp "$ROOT/services/frontend/public/favicon.svg" "$repo/services/frontend/public/favicon.svg"

node_binary=$(command -v node)
ln -s "$node_binary" "$toolchain/node"
for tool in npm go; do
  printf '#!/bin/sh\nprintf "fixture-%s\\n"\n' "$tool" >"$toolchain/$tool"
  chmod +x "$toolchain/$tool"
done
cat >"$repo/scripts/launcher.sh" <<'EOF'
#!/bin/sh
set -eu
test "$(command -v node)" = "$WHARNEX_TEST_TOOLCHAIN/node"
test "$(npm)" = fixture-npm
test "$(go)" = fixture-go
EOF
chmod +x "$repo/scripts/launcher.sh"

PATH="$toolchain:$PATH" WHARNESS_ROOT="$repo" \
  WHARNESS_DESKTOP_DATA_HOME="$fixture/desktop" WHARNESS_INSTANCE_ID=toolchain-test \
  "$ROOT/scripts/install-dev.sh" >/dev/null

# The desktop session has neither nvm nor the operator's shell startup PATH.
PATH=/usr/bin:/bin WHARNEX_TEST_TOOLCHAIN="$toolchain" \
  "$repo/dist/bin/wharnex-toolchain-test" || {
    echo 'launcher regression: desktop PATH lost the installed Node/npm/Go toolchain' >&2
    exit 1
  }
printf 'launcher toolchain checks passed.\n'
