#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$project_root"

escaped_args=$(bash -c 'printf "%s\n" --dockerhub \* prod')
expected_escaped=$'--dockerhub\n*\nprod'
test "$escaped_args" = "$expected_escaped"

unquoted_first_account=$(bash -c 'printf "%s\n" --dockerhub * prod' | sed -n '2p')
test "$unquoted_first_account" = "AGENTS.md"

source bin/src/promote-utils.sh
log_error() { printf '%s\n' "$*" >&2; }
log_info() { printf '%s\n' "$*" >&2; }

if set_dockerhub_override "$unquoted_first_account"; then
    echo "a expansão em nome de ficheiro deveria ser rejeitada como conta Docker Hub" >&2
    exit 1
fi
