#!/usr/bin/env sh

# Recovery consumes existing containers. Compose up could install a newly
# tagged image from an incomplete build and defeat the fallback.
ensure_previous_stack() {
  if [ ! -f "$STACK_ENV" ] || ! compose start $(storage_durable_services) tunnel backend frontend webapp gateway; then
    echo 'Could not start the existing Wharnex containers. Consult make stack-status; run make build when the update can be retried.' >&2
    return 1
  fi
  ensure_terminal_service || return 1
  for previous_service in $(storage_durable_services) tunnel backend frontend webapp gateway; do
    wait_service "$previous_service" 120
  done
}
