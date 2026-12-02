export const UP_LINK_DNS = '169.254.1.1'

// The namespaces are created by `unshare` rather than by pasta itself, because
// pasta would also start a new PID namespace in which Electron becomes PID 1:
// SIGTERM without a handler is then ignored, orphans are not reaped, and the
// Chromium single-instance lock records a PID the host cannot resolve. Without
// a PID namespace every process stays in the coordinator's process group, so
// the existing stop/orphan-recovery signals keep reaching Electron.
//
// OUTER runs on the host: it creates the user/net/mount namespaces, waits
// until they really exist, attaches pasta to them and returns Electron's exit
// status. Every value is positional, never interpolated into a script.
export const UP_LINK_OUTER_SCRIPT = [
  'inner=$1; r=$2; u=$3; g=$4; p=$5; d=$6; h=$7; gw=$8; b=$9; shift 9',
  '"$h" --user --map-root-user --net --mount --propagation slave -- sh -c "$inner" up-whx-link-ns "$r" "$u" "$g" "$h" "$gw" "$p" "$@" &',
  'ns=$!; host=$(readlink /proc/self/ns/net); i=0',
  'while [ "$(readlink /proc/$ns/ns/net 2>/dev/null)" = "$host" ] && [ "$i" -lt 100 ]; do sleep 0.02; i=$((i+1)); done',
  'if [ "$(readlink /proc/$ns/ns/net 2>/dev/null)" = "$host" ]; then kill -KILL "$ns" 2>/dev/null; exit 96; fi',
  'set -- --config-net --foreground --quiet -t none -u none -U none --dns-forward "$d"',
  'if [ -z "$gw" ]; then set -- "$@" --ipv4-only --address 192.0.2.2 --netmask 24 --gateway 192.0.2.1; fi',
  'if [ -n "$p" ]; then set -- "$@" -T "$p"; else set -- "$@" -T none; fi',
  '"$b" "$@" "$ns" &',
  // Watch only the bounded route/DAD startup window, never poll a live Desktop.
  'link=$!; i=0; while [ "$i" -lt 40 ] && kill -0 "$ns" 2>/dev/null && kill -0 "$link" 2>/dev/null; do sleep 0.25; i=$((i+1)); done',
  'if ! kill -0 "$link" 2>/dev/null && kill -0 "$ns" 2>/dev/null; then wait "$link"; status=$?; printf "up-whx-link: pasta exited before namespace startup completed: exit %s; check AppArmor and run make up-link-host-install\\n" "$status" >&2; kill -TERM "$ns" 2>/dev/null; wait "$ns" 2>/dev/null; exit 94; fi',
  'wait "$ns"; status=$?; kill -TERM "$link" 2>/dev/null; exit "$status"',
].join('\n')

// INNER runs as namespace root. It waits for pasta's configuration and for
// the IPv6 link-local address to finish duplicate detection (itself a netlink
// change that would fail the first page load), points DNS at pasta, then drops
// back to the real uid/gid because Chromium refuses to run as root with its
// sandbox enabled.
//
// pasta assigns the namespace address with IFA_F_NOPREFIXROUTE (mirroring the
// host, which also carries no visible connected route for that gateway under
// NetworkManager) and then tries to add the default route itself. Without a
// matching on-link route, that route add fails with ENETUNREACH, and pasta
// swallows the failure outside --debug. The loop below repairs it from
// inside the namespace with an explicit onlink route to the same gateway the
// host was using, until pasta's own route appears or the repair succeeds.
export const UP_LINK_ENTER_SCRIPT = [
  'r=$1; u=$2; g=$3; h=$4; gw=$5; p=$6; shift 6; i=0',
  'if [ -z "$gw" ]; then gw=192.0.2.1; fi',
  'while [ -z "$(ip route show default 2>/dev/null)" ] && [ "$i" -lt 100 ]; do',
  '  if [ -n "$gw" ]; then iface=$(ip -4 -o addr show scope global | awk \'{print $2; exit}\'); [ -n "$iface" ] && ip route add default via "$gw" dev "$iface" onlink 2>/dev/null; fi',
  '  sleep 0.05; i=$((i+1))',
  'done',
  '[ -n "$(ip route show default 2>/dev/null)" ] || exit 95',
  'i=0; while [ -n "$(ip -6 addr show tentative 2>/dev/null)" ] && [ "$i" -lt 30 ]; do sleep 0.1; i=$((i+1)); done',
  // Loopback aliases (127.0.0.165) reach the forwarded ports via 127.0.0.1 (ADR-0089).
  'if [ -n "$p" ] && command -v nft >/dev/null 2>&1; then nft add table ip wharnex_up_link && nft add chain ip wharnex_up_link loopback "{ type nat hook output priority -100 ; }" && nft add rule ip wharnex_up_link loopback ip daddr 127.0.0.0/8 ip daddr != 127.0.0.1 tcp dport "{ $p }" dnat to 127.0.0.1 || echo "up-whx-link: loopback alias forwarding unavailable" >&2; fi',
  'mount --bind "$r" "$(readlink -f /etc/resolv.conf)" || exit 97',
  'exec "$h" --user --map-user="$u" --map-group="$g" -- "$@"',
].join('\n')

// Keep helper and gateway as separate positional inputs across both namespace
// layers: the helper owns namespace entry while the gateway is consumed by the
// in-namespace on-link route repair. Dropping either silently regresses startup.
export function upLinkCommand({ command, args = [], ports = [], resolvPath, uid, gid, unshareCommand = 'unshare', gateway = '', pastaCommand = 'pasta' }) {
  return {
    command: 'sh',
    args: ['-c', UP_LINK_OUTER_SCRIPT, 'up-whx-link', UP_LINK_ENTER_SCRIPT, resolvPath, String(uid), String(gid), ports.join(','), UP_LINK_DNS, unshareCommand, gateway, pastaCommand, command, ...args],
  }
}

