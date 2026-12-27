#!/usr/bin/env sh
# Bootstrap counterpart of backend/internal/projectstate, before binaries exist.
set -eu
helper_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd -P)
. "$helper_dir/readiness.sh"
line_break='
'
carriage_return=$(printf '\r')
for root_argument in "${1:?project directory is required}" "${HOME:?HOME is required}"; do
  case "$root_argument" in
    *"$line_break"*|*"$carriage_return"*) printf '%s\n' 'Wharnex runtime paths cannot contain line breaks.' >&2; exit 1 ;;
  esac
done
project=$(CDPATH='' cd -- "${1:?project directory is required}" && pwd -P)
user_home=$(CDPATH='' cd -- "${HOME:?HOME is required}" && pwd -P)
base="$user_home/.wharnex"
name=$(basename -- "$project")
fail() { printf '%s\n' "$1" >&2; exit 1; }
case "$name" in /|.|'') fail 'Invalid Wharnex project-state name.' ;; esac
case "$name" in *'
'*) fail 'Invalid Wharnex project-state name.' ;; esac
[ ! -L "$base" ] || fail 'Wharnex state must be a real directory.'
[ ! -e "$base" ] || [ -d "$base" ] || fail 'Wharnex state must be a directory.'

owner() {
  [ ! -L "$1" ] && [ -d "$1" ] || fail "Project state must be a real directory: $1"
  record="$1/.wharnex-project"
  [ ! -L "$record" ] && [ -f "$record" ] || fail "Project state has no valid ownership record: $1"
  [ "$(wc -c <"$record")" -le 32768 ] || fail 'Project-state ownership record exceeds its limit.'
  value=$(cat "$record")
  [ -n "$value" ] || fail 'Empty project-state ownership record.'
  printf '%s' "$value"
}
filesystem_key() {
  birth=$(stat -c %W "$project")
  if ! [ "$birth" -gt 0 ] 2>/dev/null; then
    # BusyBox stat omits birth time; the backend image already owns Node.
    if command -v node >/dev/null 2>&1; then
      node -e 'const s=require("node:fs").statSync(process.argv[1],{bigint:true}); if(s.birthtimeNs>0n)process.stdout.write(`unix:${s.dev}:${s.ino}:${s.birthtimeNs}`)' "$project"
    fi
    return 0
  fi
  fraction=$(stat -c %w "$project" | sed -n 's/.*\.\([0-9]\{9\}\).*/\1/p')
  [ -n "$fraction" ] || return 0
  printf 'unix:%s:%s%s' "$(stat -c '%d:%i' "$project")" "$birth" "$fraction"
}
project_key=$(filesystem_key)
relocated() {
  [ -n "$project_key" ] || return 0
  found=''
  count=0
  for candidate in "$base"/* "$base"/.[!.]*; do
    [ ! -L "$candidate" ] && [ -d "$candidate" ] || continue
    count=$((count + 1))
    [ "$count" -le 2000 ] || fail 'Too many project-state entries.'
    key_file="$candidate/.wharnex-project-inode"
    [ ! -L "$key_file" ] && [ -f "$key_file" ] || continue
    # Shell-builtin prefilter: with ~1500 state directories, forking wc and cat
    # for each one made every call take seconds and the launcher call this
    # script dozens of times. Only an entry whose first line already equals the
    # key reaches the exact checks below, so the result is unchanged.
    key_line=''
    IFS= read -r key_line <"$key_file" 2>/dev/null || [ -n "$key_line" ] || continue
    [ "$key_line" = "$project_key" ] || continue
    [ "$(wc -c <"$key_file")" -le 256 ] || continue
    [ "$(cat "$key_file")" = "$project_key" ] || continue
    previous=$(owner "$candidate") || exit 1
    if [ "$previous" != "$project" ] && { [ -e "$previous" ] || [ -L "$previous" ]; }; then continue; fi
    [ -z "$found" ] || fail 'Ambiguous relocated project state.'
    found=$candidate
  done
  printf '%s' "$found"
}
resolve() {
  target="$base/$name"
  moved=$(relocated) || exit 1
  if [ -n "$moved" ]; then target=$moved; return; fi
  if [ -e "$target" ] || [ -L "$target" ]; then
    [ ! -L "$target" ] && [ -d "$target" ] || fail 'Project state must be a real directory.'
    if [ ! -e "$target/.wharnex-project" ] && [ ! -L "$target/.wharnex-project" ]; then
      recorded=''
    else
      recorded=$(owner "$target") || exit 1
    fi
    if [ "$recorded" != "$project" ]; then
      suffix=$(printf '%s' "$project" | sha256sum | cut -c1-16)
      target="$base/$name-$suffix"
      if [ -e "$target" ] || [ -L "$target" ]; then
        recorded=$(owner "$target") || exit 1
        [ "$recorded" = "$project" ] || fail 'Project-state identity collision.'
      fi
    fi
  fi
  case "$target/" in "$project/"*) fail 'Wharnex state must be outside the project.' ;; esac
}
if [ "${2:-}" = --existing ] && [ -e "$project/.harness" ]; then
  [ ! -L "$project/.harness" ] && [ -d "$project/.harness" ] || fail 'Legacy project state must be a real directory.'
  target=''
  if legacy_state_residual "$project/.harness"; then resolve; fi
  if [ -z "$target" ] || [ ! -e "$target" ]; then
    printf '%s\n' "$project/.harness"
    exit
  fi
fi
# True when a legacy tree must be handled; false when absent or when this
# project's external state exists and the tree holds nothing to reconcile.
legacy_pending() {
  [ -e "$legacy" ] || [ -L "$legacy" ] || return 1
  [ ! -L "$legacy" ] && [ -d "$legacy" ] || fail "Legacy project state must be a real directory: $legacy"
  [ -e "$target" ] || [ -L "$target" ] || return 0
  legacy_state_residual "$legacy" || fail "Both legacy and external state exist; reconcile $legacy with $target before reopening."
  return 1
}
resolve
legacy="$project/.harness"
if legacy_pending; then
  if [ "${WHARNEX_DEFER_PROJECT_STATE_MIGRATION:-0}" = 1 ]; then
    printf '%s\n' "$legacy"
    exit
  fi
  case "${2:-}" in
    --runtime|--locate)
      if project_state_migration_ready "$legacy"; then :
      else
        if [ "${2:-}" = --runtime ]; then printf '%s\n' "Wharnex state migration deferred; the existing runtime remains at $legacy" >&2; fi
        printf '%s\n' "$legacy"
        exit
      fi
      ;;
  esac
fi
if [ "${2:-}" = --locate ]; then printf '%s\n' "$target"; exit; fi

umask 077
mkdir -p "$base"
chmod 700 "$base"
# A descriptor lock, not a directory removed by an EXIT trap: dash runs an
# inherited EXIT trap in every `$(...)` subshell that exits, so a failing owner
# check removed the lock while its parent still held it, and parallel make
# targets then failed on the parent's rmdir. flock releases only when the last
# descriptor closes, so no subshell can release it for the parent.
lock="$base/.project-state-migration.flock"
exec 9>"$lock"
waited=0
# Each holder takes milliseconds, so a short retry interval lets contenders
# through promptly; a one-second interval admitted one waiter per second.
while ! flock -n 9; do
  waited=$((waited + 1))
  [ "$waited" -lt 300 ] || fail "Wharnex project-state migration is locked: $lock"
  sleep 0.1
done
trap 'exit 1' HUP INT TERM
resolve
if legacy_pending; then
  [ ! -e "$legacy/.wharnex-project" ] && [ ! -L "$legacy/.wharnex-project" ] || fail 'Legacy state contains a reserved ownership record.'
  if project_state_migration_ready "$legacy"; then :
  elif [ "${2:-}" = --runtime ]; then
    printf '%s\n' "Wharnex state migration deferred; the existing runtime remains at $legacy" >&2
    printf '%s\n' "$legacy"
    exit
  else
    fail "$migration_reason"
  fi
  # mv must remain an atomic rename: fail across filesystems rather than copy/delete.
  [ "$(stat -c %d "$legacy")" = "$(stat -c %d "$base")" ] || fail "Cannot atomically migrate project state across filesystems: $legacy -> $target"
  mv -T -- "$legacy" "$target"
else
  mkdir -p "$target"
fi
owner_tmp=$(mktemp "$target/.ownership-XXXXXX")
printf '%s' "$project" >"$owner_tmp"
mv -f "$owner_tmp" "$target/.wharnex-project"
key_tmp=$(mktemp "$target/.ownership-XXXXXX")
printf '%s' "$project_key" >"$key_tmp"
mv -f "$key_tmp" "$target/.wharnex-project-inode"
chmod 700 "$target"
printf '%s\n' "$target"
