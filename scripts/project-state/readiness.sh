# Counterpart of backend projectstate/residual.go: only real logs/run directories
# without pid records. Other tools use .harness for their own logs and locks; any
# other content, or a failed listing, stays a conflict.
legacy_state_residual() {
  residual_extra=$(find "$1" -mindepth 1 -maxdepth 1 ! \( -type d \( -name logs -o -name run \) \)) || return 1
  [ -z "$residual_extra" ] || return 1
  [ -d "$1/run" ] || return 0
  residual_pids=$(find "$1/run" -mindepth 1 -maxdepth 1 -name '*.pid') || return 1
  [ -z "$residual_pids" ]
}

# Read-only migration guard. Return 2 for a live/unfinished runtime, 1 for invalid data.
project_state_migration_ready() {
  migration_legacy=$1
  migration_reason=''
  for component in run state self-evolution; do
    [ ! -L "$migration_legacy/$component" ] || fail 'Legacy runtime components must be real directories.'
  done
  status_file="$migration_legacy/self-evolution/status"
  if [ -e "$status_file" ] || [ -L "$status_file" ]; then
    [ ! -L "$status_file" ] && [ -f "$status_file" ] && [ "$(wc -c <"$status_file")" -le 32768 ] || fail 'Invalid legacy self-evolution status.'
    phase=$(sed -n 's/^phase=//p' "$status_file")
    case "$phase" in
      restarted|rolled_back_runtime|released) ;;
      '') fail 'Invalid legacy self-evolution status.' ;;
      *) migration_reason='Settle unfinished self-evolution before migrating project state.'; return 2 ;;
    esac
  fi
  for pid_file in "$migration_legacy/run/coordinator.pid" "$migration_legacy/run/electron.pid" "$migration_legacy/state/terminald.pid"; do
    [ ! -L "$pid_file" ] || fail 'Legacy runtime pid record must be a regular file.'
    [ -e "$pid_file" ] || continue
    [ -f "$pid_file" ] && [ "$(wc -c <"$pid_file")" -le 32 ] || fail 'Invalid legacy runtime pid record.'
    runtime_pid=$(cat "$pid_file")
    case "$runtime_pid" in ''|*[!0-9]*|0) fail 'Invalid legacy runtime pid record.' ;; esac
    if kill -0 "$runtime_pid" 2>/dev/null; then
      migration_reason="Stop Wharnex and its terminal service before migrating live state: $migration_legacy"
      return 2
    fi
  done
  return 0
}
