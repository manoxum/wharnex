#!/usr/bin/env sh
# Rolling activation of one application service (SoT/ARCHITECTURE.md, ADR-0016).
#
# The replacement container starts beside the running one under the same
# network alias; the old one leaves only once the replacement can take over,
# so the gateway (which resolves aliases per request) always has a live
# upstream. The backend replacement waits in standby, preloading sessions,
# until the old backend drains (cmd/harness/handover.go). Requires `compose`
# from stack.sh. Returns 2 when the service cannot roll and the caller must
# recreate it instead; 1 on failure, after restoring the previous container.

ROLL_DNS_SETTLE=${WHARNEX_ROLL_DNS_SETTLE:-2}

roll_gateway_dynamic() {
  gateway=$(compose ps -q gateway 2>/dev/null | head -1)
  [ -n "$gateway" ] && [ "$(docker inspect -f '{{ index .Config.Labels "wharnex.gateway-resolution" }}' "$gateway" 2>/dev/null)" = dynamic ]
}

# A service rolls only when the gateway follows replicas and, for the backend,
# when the running backend can hand over: an older backend does not drain or
# hold the runtime lock, so a replacement beside it would act concurrently.
roll_supported() {
  service=$1
  old=$2
  roll_gateway_dynamic || return 1
  case "$service" in
    frontend|webapp) return 0 ;;
    backend) [ "$(docker inspect -f '{{ index .Config.Labels "wharnex.handover" }}' "$old" 2>/dev/null)" = v1 ] ;;
    *) return 1 ;;
  esac
}

roll_wait() { # container limit condition: condition is ready | standby
  container=$1
  limit=$2
  condition=$3
  attempts=0
  while [ "$attempts" -lt $((limit * 5)) ]; do
    state=$(docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$container" 2>/dev/null || echo gone)
    case "$state" in exited*|dead*|gone|*unhealthy) return 1 ;; esac
    # A replacement that found no owner to wait for serves at once, so being
    # healthy also ends a wait for standby.
    case "$state" in 'running healthy') return 0 ;; esac
    if [ "$condition" = standby ]; then
      docker logs "$container" 2>&1 | grep -Eq 'runtime handover: (preloaded|preload skipped)' && return 0
    fi
    attempts=$((attempts + 1))
    sleep 0.2
  done
  return 1
}

roll_service() {
  service=$1
  limit=${2:-180}
  old=$(compose ps -q "$service" 2>/dev/null || true)
  [ "$(printf '%s\n' "$old" | grep -c .)" -eq 1 ] || return 2
  roll_supported "$service" "$old" || return 2
  compose up -d --no-deps --no-recreate --scale "$service=2" "$service" || return 1
  new=$(compose ps -q "$service" 2>/dev/null | grep -vxF "$old" | head -1)
  [ -n "$new" ] || return 1
  ready=ready
  [ "$service" = backend ] && ready=standby
  if ! roll_wait "$new" "$limit" "$ready"; then
    echo "Replacement $service did not become ready; the running one is kept." >&2
    docker logs --tail=80 "$new" >&2 2>&1 || true
    docker rm -f "$new" >/dev/null 2>&1 || true
    return 1
  fi
  # Every gateway resolution must include the replacement before the running
  # container leaves (the gateway caches an alias for 1 s).
  sleep "$ROLL_DNS_SETTLE"
  docker stop -t 30 "$old" >/dev/null
  if ! roll_wait "$new" "$limit" ready; then
    echo "Replacement $service failed after takeover; restoring the previous container." >&2
    docker logs --tail=80 "$new" >&2 2>&1 || true
    docker rm -f "$new" >/dev/null 2>&1 || true
    docker start "$old" >/dev/null && roll_wait "$old" "$limit" ready
    return 1
  fi
  docker rm "$old" >/dev/null
}
