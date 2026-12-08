#!/bin/bash
# promote-watch.sh — File watcher for local development
#
# Monitors host paths and reacts to changes by syncing files into containers,
# running exec commands, or restarting / rebuilding services.
# Does NOT depend on `docker compose watch`.
#
# Uses inotifywait (inotify-tools) in persistent monitor mode when available;
# falls back to md5sum polling.
#
# Schema (promote.yml):
#   dev:
#     watch:
#       <service-name>:
#         actions:
#           - path:    <host-path>
#             action:  <action>
#             target:  <container-path>   # sync-type actions
#             service: <compose-service>  # optional override
#             exec:
#               - <shell-command>
#
# Actions: sync  sync+restart  sync+exec  restart  exec  exec+restart  rebuild  recreate

# ============================================================================
# YAML HELPERS  (pure-bash; no yq / python required)
# ============================================================================

_promote_yml_dev_watch_names() {
    [ ! -f "promote.yml" ] && return
    local state=0
    while IFS= read -r line; do
        case "$state" in
        0) [[ "$line" =~ ^dev:[[:space:]]*$ ]] && state=1 ;;
        1)
            [[ "$line" =~ ^[a-zA-Z_] ]] && state=0
            [[ "$line" =~ ^"  watch:"[[:space:]]*$ ]] && state=2
            ;;
        2)
            if [[ "$line" =~ ^"  "[a-zA-Z_] ]] && [[ ! "$line" =~ ^"  watch:" ]]; then
                state=1; continue
            fi
            if [[ "$line" =~ ^"    "([a-zA-Z_][a-zA-Z0-9_-]*)":"[[:space:]]*$ ]]; then
                echo "${BASH_REMATCH[1]}"
            fi
            ;;
        esac
    done < "promote.yml"
}

# Output format per line: path \x1f target \x1f action \x1f service_override [\x1f exec...]
# YAML indentation (2-space):
#   dev(0) > watch(2) > svc(4) > actions(6) > entry(8) > fields(10) > exec-items(12)
_promote_yml_dev_watch_entries() {
    local svc="$1"
    [ ! -f "promote.yml" ] && return

    local SEP=$'\x1f'
    local state=0
    local e_path="" e_action="sync" e_target="" e_service="" in_exec=false
    local -a e_execs=()

    _dwe_flush() {
        [ -z "$e_path" ] && return
        local out="${e_path}${SEP}${e_target}${SEP}${e_action}${SEP}${e_service}"
        local ec; for ec in "${e_execs[@]}"; do out+="${SEP}${ec}"; done
        printf '%s\n' "$out"
        e_path="" e_action="sync" e_target="" e_service="" in_exec=false; e_execs=()
    }

    while IFS= read -r line; do
        case "$state" in
        0) [[ "$line" =~ ^dev:[[:space:]]*$ ]] && state=1 ;;
        1)
            [[ "$line" =~ ^[a-zA-Z_] ]] && { _dwe_flush; state=0; continue; }
            [[ "$line" =~ ^"  watch:"[[:space:]]*$ ]] && state=2
            ;;
        2)
            if [[ "$line" =~ ^"  "[a-zA-Z_] ]] && [[ ! "$line" =~ ^"  watch:" ]]; then
                _dwe_flush; state=1; continue
            fi
            [[ "$line" == "    ${svc}:" ]] && state=3
            ;;
        3)
            # next service at 4-space level
            if [[ "$line" =~ ^"    "[a-zA-Z_] ]] && [[ "$line" != "    ${svc}:" ]]; then
                _dwe_flush; state=2; continue
            fi
            [[ "$line" =~ ^"  "[a-zA-Z_] ]] && { _dwe_flush; state=1; continue; }
            [[ "$line" =~ ^[a-zA-Z_] ]]     && { _dwe_flush; state=0; continue; }
            [[ "$line" =~ ^"      actions:"[[:space:]]*$ ]] && state=4
            ;;
        4)
            # exec list item (check before resetting in_exec)
            if $in_exec && [[ "$line" =~ ^"            - "(.+)$ ]]; then
                e_execs+=("${BASH_REMATCH[1]}"); continue
            fi
            in_exec=false
            # exit conditions
            [[ "$line" =~ ^"      "[a-zA-Z_] ]] && { _dwe_flush; state=3; continue; }
            [[ "$line" =~ ^"    "[a-zA-Z_] ]]   && { _dwe_flush; state=2; continue; }
            [[ "$line" =~ ^"  "[a-zA-Z_] ]]     && { _dwe_flush; state=1; continue; }
            [[ "$line" =~ ^[a-zA-Z_] ]]         && { _dwe_flush; state=0; continue; }
            # new entry (inline-key short form)
            if [[ "$line" =~ ^"        - path: "(.+)$ ]]; then
                _dwe_flush
                e_path="${BASH_REMATCH[1]}"; e_action="sync"; e_target=""; e_service=""; in_exec=false; e_execs=()
                continue
            fi
            # fields (only when inside an active entry)
            [ -z "$e_path" ] && continue
            if   [[ "$line" =~ ^"          path: "(.+)$ ]];    then e_path="${BASH_REMATCH[1]}"
            elif [[ "$line" =~ ^"          action: "(.+)$ ]];  then e_action="${BASH_REMATCH[1]}"
            elif [[ "$line" =~ ^"          target: "(.+)$ ]];  then e_target="${BASH_REMATCH[1]}"
            elif [[ "$line" =~ ^"          service: "(.+)$ ]]; then e_service="${BASH_REMATCH[1]}"
            elif [[ "$line" =~ ^"          exec:"[[:space:]]*$ ]]; then in_exec=true
            fi
            ;;
        esac
    done < "promote.yml"
    [ "$state" = "4" ] && _dwe_flush
}

# ============================================================================
# WATCH COMMAND
# ============================================================================

cmd_watch() {
    if [[ "${1:-}" == "--help" ]] || [[ "${1:-}" == "-h" ]]; then
        cat << 'EOF'
Usage: bin/promote watch [<name>] [options]

File watcher that reacts to local changes and drives running containers via
docker cp / docker exec / docker compose build — NO dependency on docker watch.
Uses inotifywait (inotify-tools) in persistent monitor mode; falls back to
md5sum polling.

NAMED WATCHER (configure in promote.yml)
  bin/promote watch              # run ALL watchers in parallel
  bin/promote watch <name>       # run a single named watcher

Schema (promote.yml):
  dev:
    watch:
      backend:             # watcher group / default service name
        actions:
          - path:   ./services/be/package.json
            action: exec+restart
            exec:
              - npm install
          - path:   ./services/be/dev.dockerfile
            action: rebuild

ACTIONS
  sync          docker cp host→container  (requires 'target')
  sync+restart  docker cp then restart
  sync+exec     docker cp then exec
  restart       restart service only
  exec          run commands inside container
  exec+restart  run commands then restart
  rebuild       docker compose build + up --no-deps
  recreate      up --force-recreate --no-deps (no rebuild)
  touch         docker exec touch <container-path> — notifies the service about
                the change without restarting. Requires 'target'. Maps the changed
                host path to the container path using path/target as root pair,
                so the service (Vite HMR, NestJS --watch) can do a partial reload.

FIELDS
  path     Host path (file or directory)
  action   See above
  target   Container path  (sync-type and touch)
  service  Compose service (optional; defaults to group name)
  exec     Shell commands to run inside the container

CLI OPTIONS  (ad-hoc mode)
  --service <name>           Target service
  --path <h>:<c>:<a>         Path spec (repeatable)
  --exec <cmd>               Shell command (repeatable)
  --interval <sec>           Polling interval (default: 2)
  --compose-files <f,f,...>  Override compose files
  -h, --help                 Show this help
EOF
        exit 0
    fi

    local positional_name=""
    local service=""
    local -a path_specs=()
    local -a path_entry_execs=()    # parallel: per-entry exec (\x1f-joined)
    local -a path_entry_services=() # parallel: per-entry service override
    local -a exec_cmds=()           # global exec fallback
    local interval=2
    local custom_compose_files=""

    # First positional arg = named watcher
    if [[ -n "${1:-}" ]] && [[ "${1:-}" != --* ]] && [[ "${1:-}" != -* ]]; then
        positional_name="$1"; shift
    fi

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --service)       service="$2";   shift 2 ;;
            --path)
                path_specs+=("$2")
                path_entry_execs+=("")
                path_entry_services+=("")
                shift 2 ;;
            --exec)          exec_cmds+=("$2");  shift 2 ;;
            --interval)      interval="$2";      shift 2 ;;
            --compose-files) custom_compose_files="$2"; shift 2 ;;
            *) shift ;;
        esac
    done

    # ── Load entries from promote.yml dev.watch.<name> ───────────────────────
    if [[ -n "$positional_name" ]] && [[ ${#path_specs[@]} -eq 0 ]]; then
        [[ -z "$service" ]] && service="$positional_name"
        local _SEP=$'\x1f'
        while IFS= read -r _entry_line; do
            [[ -z "$_entry_line" ]] && continue
            local -a _p=()
            IFS="$_SEP" read -ra _p <<< "$_entry_line"
            local _ep="${_p[0]:-}" _et="${_p[1]:-}" _ea="${_p[2]:-sync}" _es="${_p[3]:-}"
            [[ -z "$_ep" ]] && continue
            path_specs+=("${_ep}:${_et}:${_ea}")
            path_entry_services+=("$_es")
            if [[ ${#_p[@]} -gt 4 ]]; then
                local _pe="${_p[4]}"
                local _pi; for (( _pi=5; _pi<${#_p[@]}; _pi++ )); do
                    _pe+="${_SEP}${_p[$_pi]}"
                done
                path_entry_execs+=("$_pe")
            else
                path_entry_execs+=("")
            fi
        done < <(_promote_yml_dev_watch_entries "$positional_name")
    fi

    # ── No service/paths → run ALL watchers in parallel ──────────────────────
    if [[ -z "$service" ]] && [[ ${#path_specs[@]} -eq 0 ]]; then
        local -a _watcher_names=()
        while IFS= read -r _n; do
            [[ -n "$_n" ]] && _watcher_names+=("$_n")
        done < <(_promote_yml_dev_watch_names)

        if [[ ${#_watcher_names[@]} -eq 0 ]]; then
            log_error "No watchers under 'dev.watch:' in promote.yml."
            exit 1
        fi

        log_header "Watch Mode — all watchers"
        local -a _pids=()
        for _wname in "${_watcher_names[@]}"; do
            log_info "Starting watcher: $_wname"
            cmd_watch "$_wname" &
            _pids+=($!)
        done
        trap 'kill "${_pids[@]}" 2>/dev/null; exit 0' INT TERM
        wait "${_pids[@]}" || true   # ignore child exit codes — loop restarts on its own
        return 0
    fi

    # ── Single-service watcher ────────────────────────────────────────────────
    if [[ -z "$service" ]]; then
        log_error "--service is required (or define a named watcher in promote.yml under dev.watch:)"
        exit 1
    fi
    if [[ ${#path_specs[@]} -eq 0 ]]; then
        log_error "No path entries found (check promote.yml dev.watch:${service}:actions:)"
        exit 1
    fi

    ensure_docker_context

    local _stage _env_file
    _stage=$(get_current_stage); _stage="${_stage:-main}"
    _env_file=""
    for _f in ".env.${_stage}" ".env.local" ".env" "stack.env"; do
        [[ -f "$_f" ]] && _env_file="$_f" && break
    done

    local -a _compose_args=("${COMPOSE_FILES[@]}")
    if [[ -n "$custom_compose_files" ]]; then
        _compose_args=()
        IFS=',' read -ra _cf_list <<< "$custom_compose_files"
        for _cf in "${_cf_list[@]}"; do
            _cf=$(echo "$_cf" | xargs)
            [[ -f "$_cf" ]] && _compose_args+=("-f" "$_cf")
        done
    fi

    local _project; _project=$(get_project_name)

    # ── Compose helper ───────────────────────────────────────────────────────
    _dc() {
        docker --config "$(pwd)" compose \
            -p "$_project" ${_env_file:+--env-file "$_env_file"} \
            "${_compose_args[@]}" "$@"
    }

    _container_id_for() {
        _dc ps -q "${1:-$service}" 2>/dev/null | head -1
    }

    local _cid
    _cid=$(_container_id_for "$service")
    if [[ -z "$_cid" ]]; then
        log_error "Service '$service' is not running. Start it first with 'bin/promote dev'."
        exit 1
    fi

    log_header "Watch Mode — $service"
    log_info "Container: $_cid"
    local _SEP=$'\x1f'
    local _idx
    for _idx in "${!path_specs[@]}"; do
        local _svc_lbl="${path_entry_services[$_idx]:-$service}"
        log_info "  path   : ${path_specs[$_idx]}  [service: $_svc_lbl]"
        local _pe="${path_entry_execs[$_idx]:-}"
        if [[ -n "$_pe" ]]; then
            local -a _ecs=(); IFS="$_SEP" read -ra _ecs <<< "$_pe"
            local _ec; for _ec in "${_ecs[@]}"; do log_info "    exec : $_ec"; done
        fi
    done
    if [[ ${#exec_cmds[@]} -gt 0 ]]; then
        log_info "  exec (global): ${exec_cmds[*]}"
    fi

    # ── Path spec parser ─────────────────────────────────────────────────────
    # Splits "host:container:action" into _w_host _w_ctr _w_action
    _parse_spec() {
        local _s="$1"
        _w_host="${_s%%:*}"
        local _r="${_s#*:}"
        if [[ "$_r" == *:* ]]; then
            _w_ctr="${_r%%:*}"
            _w_action="${_r#*:}"
        else
            _w_ctr="$_r"
            _w_action="sync"
        fi
        if [[ "$_w_ctr" == "-" ]]; then _w_ctr=""; fi
    }

    # ── Action helpers ───────────────────────────────────────────────────────
    _exec_cmds() {
        local _svc="${1:-$service}" _pe="${2:-}"
        local -a _cmds=()
        if [[ -n "$_pe" ]]; then
            IFS="$_SEP" read -ra _cmds <<< "$_pe"
        else
            _cmds=("${exec_cmds[@]}")
        fi
        local _c
        for _c in "${_cmds[@]}"; do
            log_step "Exec" "[$_svc] $_c"
            _dc exec -T "$_svc" sh -c "$_c" || log_warning "exec failed (exit $?): $_c"
        done
    }

    _do_restart() {
        local _svc="${1:-$service}"
        log_step "Restart" "$_svc"
        _dc restart "$_svc" || log_warning "restart failed for $_svc"
        if [[ "$_svc" == "$service" ]]; then _cid=$(_container_id_for "$service"); fi
    }

    _do_recreate() {
        local _svc="${1:-$service}"
        log_step "Recreate" "$_svc"
        _dc up -d --force-recreate --no-deps "$_svc" || log_warning "recreate failed for $_svc"
        if [[ "$_svc" == "$service" ]]; then _cid=$(_container_id_for "$service"); fi
    }

    _do_rebuild() {
        local _svc="${1:-$service}"
        log_step "Rebuild" "$_svc"
        _dc build "$_svc" && \
            _dc up -d --no-deps "$_svc" || log_warning "rebuild failed for $_svc"
        if [[ "$_svc" == "$service" ]]; then _cid=$(_container_id_for "$service"); fi
    }

    # ── Core change handler ──────────────────────────────────────────────────
    _on_change() {
        local _changed="${1:-}"
        log_step "Change detected" "${_changed:-"(unknown path)"}"
        local -a _rebuilt=()
        local _i _w_host _w_ctr _w_action

        for _i in "${!path_specs[@]}"; do
            _parse_spec "${path_specs[$_i]}"
            local _pe="${path_entry_execs[$_i]:-}"
            local _eff="${path_entry_services[$_i]:-$service}"

            # Skip entries whose path doesn't match the changed file
            if [[ -n "$_changed" ]] && [[ "$_changed" != "$_w_host"* ]]; then
                continue
            fi

            case "$_w_action" in
                sync)
                    [[ -z "$_w_ctr" ]] && continue
                    local _ecid; _ecid=$(_container_id_for "$_eff")
                    if [[ -n "$_ecid" ]]; then
                        log_info "sync → $_eff:$_w_ctr"
                        docker cp "$_w_host" "${_ecid}:${_w_ctr}" 2>/dev/null \
                            || log_warning "docker cp failed: $_w_host"
                    fi
                    ;;
                sync+restart)
                    if [[ -n "$_w_ctr" ]]; then
                        local _ecid; _ecid=$(_container_id_for "$_eff")
                        [[ -n "$_ecid" ]] && docker cp "$_w_host" "${_ecid}:${_w_ctr}" 2>/dev/null \
                            || log_warning "docker cp failed: $_w_host"
                    fi
                    _do_restart "$_eff"
                    ;;
                sync+exec)
                    if [[ -n "$_w_ctr" ]]; then
                        local _ecid; _ecid=$(_container_id_for "$_eff")
                        [[ -n "$_ecid" ]] && docker cp "$_w_host" "${_ecid}:${_w_ctr}" 2>/dev/null \
                            || log_warning "docker cp failed: $_w_host"
                    fi
                    _exec_cmds "$_eff" "$_pe"
                    ;;
                restart)
                    _do_restart "$_eff"
                    ;;
                exec)
                    _exec_cmds "$_eff" "$_pe"
                    ;;
                exec+restart)
                    _exec_cmds "$_eff" "$_pe"
                    _do_restart "$_eff"
                    ;;
                rebuild)
                    local _already=false
                    local _r; for _r in "${_rebuilt[@]}"; do
                        if [[ "$_r" == "$_eff" ]]; then _already=true; break; fi
                    done
                    if ! $_already; then
                        _do_rebuild "$_eff"
                        _rebuilt+=("$_eff")
                    fi
                    ;;
                recreate)
                    _do_recreate "$_eff"
                    ;;
                touch)
                    # Notify the container that a specific file changed so the
                    # running service (Vite HMR, NestJS --watch) can do a partial
                    # reload without a full container restart.
                    [[ -z "$_w_ctr" ]] && continue
                    local _ecid; _ecid=$(_container_id_for "$_eff")
                    [[ -z "$_ecid" ]] && continue
                    local _rel _touch_target
                    if [[ -n "$_changed" && "$_changed" != "$_w_host" ]]; then
                        # Precise: map the changed host path into the container tree
                        _rel="${_changed#${_w_host}}"
                        [[ "${_rel:0:1}" != "/" ]] && _rel="/$_rel"
                        _touch_target="${_w_ctr%/}${_rel}"
                    else
                        _touch_target="$_w_ctr"
                    fi
                    log_step "Touch" "[$_eff] $_touch_target"
                    docker exec "$_ecid" touch "$_touch_target" 2>/dev/null \
                        || log_warning "touch failed: $_touch_target"
                    ;;
                *)
                    log_warning "Unknown action '$_w_action'"
                    ;;
            esac
        done
    }

    # ── Collect unique host paths for the watcher ────────────────────────────
    local -a _host_paths=()
    local _s; for _s in "${path_specs[@]}"; do
        local _w_host _w_ctr _w_action; _parse_spec "$_s"
        _host_paths+=("$_w_host")
    done

    log_info "Watching ${#_host_paths[@]} path(s)..."

    # ── Watch loop ────────────────────────────────────────────────────────────
    # inotifywait monitor mode: persistent, no restart overhead per event.
    # Outer loop restarts inotifywait automatically if it ever exits.
    if command -v inotifywait &>/dev/null; then
        log_info "Backend: inotifywait (monitor mode) — Ctrl+C to stop"
        echo ""
        while true; do
            # -m  persistent monitor (stays running, streams events)
            # -r  recursive for directories
            # close_write: file fully written; avoids duplicate fires on partial writes
            inotifywait -m -r \
                -e close_write,create,delete,moved_to \
                --format '%w%f' -q \
                "${_host_paths[@]}" 2>/dev/null | \
            while IFS= read -r _changed; do
                # Debounce: collect all events arriving within 200 ms, then
                # process each unique path (covers burst saves like "save all").
                local -a _burst=("$_changed")
                while IFS= read -r -t 0.2 _extra 2>/dev/null; do
                    [[ -n "$_extra" ]] && _burst+=("$_extra")
                done
                local -A _burst_seen=()
                local _bc; for _bc in "${_burst[@]}"; do
                    [[ -n "${_burst_seen[$_bc]:-}" ]] && continue
                    _burst_seen["$_bc"]=1
                    _on_change "$_bc"
                done
            done
            # inotifywait exited (path deleted, signal, etc.) — restart after delay
            log_warning "inotifywait exited — restarting in 2s..."
            sleep 2
        done
    else
        log_warning "inotifywait not found — using polling (install inotify-tools for better performance)"
        log_info "Backend: polling every ${interval}s — Ctrl+C to stop"
        echo ""

        # Per-file md5sum for file watches; find -newer marker for directory watches.
        # Directory markers are temp files whose mtime is the last poll timestamp.
        declare -A _sums=()
        declare -A _dir_markers=()
        local _hp
        for _hp in "${_host_paths[@]}"; do
            if [[ -f "$_hp" ]]; then
                _sums["$_hp"]=$(md5sum "$_hp" 2>/dev/null | cut -d' ' -f1)
            elif [[ -d "$_hp" ]]; then
                local _marker; _marker=$(mktemp "/tmp/.promote-poll-XXXXXX")
                _dir_markers["$_hp"]="$_marker"
                # Back-date the marker slightly so the first poll finds nothing
                touch -t "$(date -d '1 second ago' '+%Y%m%d%H%M.%S' 2>/dev/null || date '+%Y%m%d%H%M.%S')" "$_marker" 2>/dev/null || true
            fi
        done
        trap 'rm -f "${_dir_markers[@]}" 2>/dev/null' EXIT

        while true; do
            sleep "$interval"
            for _hp in "${_host_paths[@]}"; do
                if [[ -f "$_hp" ]]; then
                    local _cur; _cur=$(md5sum "$_hp" 2>/dev/null | cut -d' ' -f1)
                    if [[ "${_sums[$_hp]:-}" != "$_cur" ]]; then
                        _sums["$_hp"]="$_cur"
                        _on_change "$_hp"
                    fi
                elif [[ -d "$_hp" ]]; then
                    local _marker="${_dir_markers[$_hp]:-}"
                    [[ -z "$_marker" ]] && continue
                    # Collect files modified after the last poll marker
                    local -a _new_files=()
                    while IFS= read -r _f; do
                        [[ -n "$_f" ]] && _new_files+=("$_f")
                    done < <(find "$_hp" -newer "$_marker" -type f 2>/dev/null)
                    if [[ ${#_new_files[@]} -gt 0 ]]; then
                        touch "$_marker"  # advance marker before processing
                        local _f; for _f in "${_new_files[@]}"; do
                            _on_change "$_f"
                        done
                    fi
                fi
            done
        done
    fi
}
