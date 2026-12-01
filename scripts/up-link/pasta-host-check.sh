#!/bin/sh
set -eu
ROOT=${WHARNESS_ROOT:-$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)}
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT HUP INT TERM
mkdir -p "$fixture/bin" "$fixture/root/etc/apparmor.d/abstractions"
# Simulate the packaged pasta failing at exec while the dedicated copy runs.
cat > "$fixture/bin/pasta" <<'EOF'
#!/bin/sh
case "$0" in */bin/pasta) exit 139;; esac
exit 0
EOF
printf '#!/bin/sh\nexit 0\n' > "$fixture/bin/unshare"
chmod 0755 "$fixture/bin/pasta" "$fixture/bin/unshare"
touch "$fixture/root/etc/apparmor.d/abstractions/pasta"
for tool in ip mount; do
  printf '#!/bin/sh\nexit 0\n' > "$fixture/bin/$tool"
  chmod 0755 "$fixture/bin/$tool"
done
run_installer() {
  PATH="$fixture/bin:$PATH" WHARNESS_ROOT="$ROOT" \
  WHARNESS_UP_LINK_HOST_ROOT="$fixture/root" WHARNESS_UP_LINK_RESTRICTED=1 \
  WHARNESS_UP_LINK_UNSHARE_SOURCE="$fixture/bin/unshare" \
  WHARNESS_UP_LINK_APPARMOR_PARSER=/bin/true \
  "$ROOT/scripts/up-whx-link-host.sh" "$@"
}
run_installer install >/dev/null
helper="$fixture/root/opt/wharnex/libexec/wharnex-up-link-pasta"
profile="$fixture/root/etc/apparmor.d/wharnex-up-link-pasta"
cmp "$fixture/bin/pasta" "$helper"
cmp "$ROOT/services/desktop/apparmor/wharnex-up-link-pasta" "$profile"
run_installer check
printf '# stale\n' >> "$helper"
if run_installer check >/dev/null 2>&1; then
  echo 'up-link accepted a stale dedicated pasta helper' >&2; exit 1
fi
run_installer install >/dev/null
cmp "$fixture/bin/pasta" "$helper"
# Without an AppArmor abstraction, a broken system executable must fail early.
rm "$fixture/root/etc/apparmor.d/abstractions/pasta"
if run_installer check >"$fixture/error.log" 2>&1; then
  echo 'up-link accepted a pasta executable that cannot start' >&2; exit 1
fi
grep -q 'pasta executable probe failed' "$fixture/error.log"
printf 'up-link dedicated pasta checks passed.\n'
