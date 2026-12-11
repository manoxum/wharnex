#!/usr/bin/env sh
set -eu

ROOT=${WHARNESS_ROOT:-$(CDPATH='' cd -- "$(dirname -- "$0")/../.." && pwd)}
WHARNEX_PROJECT_STATE=$("$ROOT/scripts/project-state/location.sh" "$ROOT" --runtime)
. "$ROOT/scripts/project-state/environment.sh"

make -C "$ROOT" --no-print-directory up-link-host-install
make -C "$ROOT" --no-print-directory build-runner

# Old human PTYs cannot adopt new history/socket paths in place. Keep their
# complete runtime generation available until the operator's full shutdown.
if [ "$WHARNEX_DEFER_PROJECT_STATE_MIGRATION" = 1 ]; then
  printf '%s\n' 'Wharnex build staged; activation and state migration wait for a complete shutdown. Existing services and terminals were preserved.'
  exit 0
fi

WHARNESS_ROOT="$ROOT" "$ROOT/scripts/stack.sh" ensure
make -C "$ROOT" --no-print-directory storage-prune
make -C "$ROOT" --no-print-directory storage-reclaim
WHARNESS_ROOT="$ROOT" "$ROOT/scripts/source-fingerprint.sh" write
printf '%s\n' 'Wharnex build complete; backend/frontend/webapp reconciled and durable tunnel/database preserved.'
make -C "$ROOT" --no-print-directory desk-build-all
