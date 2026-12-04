#!/usr/bin/env sh
# Proves that the gateway reaches a replacement backend without being restarted
# and that an overlapping replica swap (start new, then stop old) drops no
# request. Uses throwaway containers on a private network; needs Docker.
set -eu

root=${WHARNESS_ROOT:-$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)}
id="whx-gw-swap-$$"
net="$id-net"
image=nginx:1.27-alpine
work=$(mktemp -d)
cleanup() {
  docker rm -f "$id-gw" "$id-a" "$id-b" >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT INT TERM

stub() { # name: an upstream answering /api/ with its own name
  printf 'server { listen 8080; location / { return 200 "%s\\n"; } }\n' "$1" >"$work/$1.conf"
  docker run -d --name "$id-$1" --network "$net" --network-alias backend \
    -v "$work/$1.conf:/etc/nginx/conf.d/default.conf:ro" "$image" >/dev/null
  until docker exec "$id-$1" wget -q -O /dev/null http://127.0.0.1:8080/ 2>/dev/null; do sleep 0.1; done
}

docker network create "$net" >/dev/null
stub a
docker run -d --name "$id-gw" --network "$net" -p 127.0.0.1::8080 \
  -v "$root/services/gateway/nginx.conf:/etc/nginx/conf.d/default.conf:ro" "$image" >/dev/null
port=$(docker port "$id-gw" 8080/tcp | head -1 | sed 's/.*://')
until curl -fsS "http://127.0.0.1:$port/api/x" >/dev/null 2>&1; do sleep 0.1; done

(
  end=$(( $(date +%s) + 6 ))
  while [ "$(date +%s)" -lt "$end" ]; do
    curl -s --max-time 1 -o "$work/body" -w '%{http_code} ' "http://127.0.0.1:$port/api/x" >>"$work/codes" || printf '000 ' >>"$work/codes"
    tr -d '\n' <"$work/body" >>"$work/names" 2>/dev/null || true; printf ' ' >>"$work/names"
    sleep 0.02
  done
) &
load=$!
sleep 1
stub b                       # the replacement is up before the old one leaves
sleep 2                      # and outlives the gateway's 1 s DNS cache, so every resolution includes it
docker stop -t 2 "$id-a" >/dev/null
docker rm "$id-a" >/dev/null
wait "$load"

total=$(wc -w <"$work/codes")
failed=$(tr ' ' '\n' <"$work/codes" | grep -cv '^200$' || true)
last=$(tr ' ' '\n' <"$work/names" | grep -v '^$' | tail -1)
echo "requests=$total failed=$failed last_upstream=$last codes=$(tr " " "\n" <"$work/codes" | sort | uniq -c | tr -s " \n" " ")"
[ "$total" -gt 50 ] || { echo 'load generator did not run' >&2; exit 1; }
[ "$failed" -eq 0 ] || { echo 'overlapping swap dropped requests' >&2; exit 1; }
[ "$last" = b ] || { echo 'gateway did not reach the replacement backend' >&2; exit 1; }
echo 'gateway follows a replaced backend without restart and an overlapping swap drops no request'
