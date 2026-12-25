#!/bin/bash
# Bash completion for promote command

_promote_init_completion() {
    if declare -F _init_completion >/dev/null 2>&1; then
        _init_completion
        return
    fi

    COMPREPLY=()
    words=("${COMP_WORDS[@]}")
    cword="${COMP_CWORD}"
    cur="${COMP_WORDS[COMP_CWORD]}"
    prev="${COMP_WORDS[COMP_CWORD-1]}"
}

_promote_reply() {
    local reply
    COMPREPLY=()
    while IFS= read -r reply; do
        COMPREPLY+=("$reply")
    done < <(compgen -W "$1" -- "$cur")
}

_promote_stages() {
    if [ -f promote.yml ]; then
        sed -n '/^stages:/,/^[^[:space:]]/p' promote.yml 2>/dev/null \
            | sed -n 's/^[[:space:]]*-[[:space:]]*//p'
    else
        printf '%s\n' main dev test prod
    fi
}

_promote_envs() {
    {
        _promote_stages
        printf '%s\n' local prod test dev main
        for file in .env.*; do
            [ -f "$file" ] || continue
            printf '%s\n' "${file#.env.}"
        done
    } | awk 'NF && !seen[$0]++'
}

_promote_auth_users() {
    {
        # Quote or escape this value when executing so the shell does not
        # expand it as a filesystem glob. promote resolves it to project
        # profiles only.
        printf '%s\n' '*'
        [ -d .kaxf ] && find .kaxf -mindepth 1 -maxdepth 1 -type d ! -name '.*' -printf '%f\n' 2>/dev/null
        [ -d "${HOME}/.kaxf" ] && find "${HOME}/.kaxf" -mindepth 1 -maxdepth 1 -type d ! -name '.*' -printf '%f\n' 2>/dev/null
        [ -d .promote ] && find .promote -mindepth 1 -maxdepth 1 -type d -printf '%f\n' 2>/dev/null
        [ -d "${HOME}/.promote" ] && find "${HOME}/.promote" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' 2>/dev/null
    } | awk 'NF && !seen[$0]++'
}

_promote_compose_files() {
    find . -maxdepth 1 \( -name 'docker-compose.yml' -o -name 'docker-compose.*.yml' \) -printf '%f\n' 2>/dev/null | sort -u
}

_promote_extra_compose_names() {
    local file name
    while IFS= read -r file; do
        [ "$file" = "docker-compose.yml" ] && continue
        name="${file#docker-compose.}"
        name="${name%.yml}"
        printf '+%s\n' "$name"
    done < <(_promote_compose_files)
}

_promote_services_from_files() {
    local file
    for file in docker-compose.yml docker-compose.*.yml; do
        [ -f "$file" ] || continue
        awk '
            /^services:[[:space:]]*$/ { in_services=1; next }
            in_services && /^[^[:space:]]/ { in_services=0 }
            in_services && /^[[:space:]]{2}[A-Za-z0-9_.-]+:[[:space:]]*$/ {
                service=$1
                sub(/:$/, "", service)
                print service
            }
        ' "$file"
    done
}

_promote_services() {
    local services
    services=$(docker compose config --services 2>/dev/null || true)
    if [ -n "$services" ]; then
        printf '%s\n' "$services"
    else
        _promote_services_from_files
    fi | awk 'NF && !seen[$0]++'
}

_promote_versions() {
    if [ -f VERSION ]; then
        cat VERSION
    fi
}

_promote_has_seen_word() {
    local candidates="$1"
    local start="${2:-2}"
    local end=$((cword - 1))
    local i word
    candidates="${candidates//$'\n'/ }"

    for ((i=start; i<=end; i++)); do
        word="${words[i]}"
        case " $candidates " in
            *" $word "*) return 0 ;;
        esac
    done

    return 1
}

_promote_value_for_previous_option() {
    case "$prev" in
        --from|--to|--stage|--before|--after)
            _promote_reply "$(_promote_stages)"
            return 0
            ;;
        --service)
            _promote_reply "$(_promote_services)"
            return 0
            ;;
        --dockerhub)
            # Docker Hub accounts managed by `promote auth create` are the
            # same accounts available to `promote auth copy`.
            _promote_reply "$(_promote_auth_users)"
            return 0
            ;;
        --from-version|--to-version|--version)
            _promote_reply "$(_promote_versions)"
            return 0
            ;;
        --retry|--length|-t|--timeout)
            _promote_reply "1 2 3 5 10 20 30 60"
            return 0
            ;;
        --type)
            _promote_reply "password secret"
            return 0
            ;;
        --output|-o)
            compopt -o dirnames 2>/dev/null || true
            COMPREPLY=($(compgen -d -- "$cur"))
            return 0
            ;;
        --file|-f)
            _promote_reply "$(_promote_compose_files)"
            return 0
            ;;
    esac

    return 1
}

_promote_complete_root() {
    local commands="init plan execute exec promote publish republish main downgrade status stage stages help normalize auth build pull run stop check env install declare context"
    local flags="-h --help"
    _promote_reply "$commands $flags"
}

_promote_complete_promotion() {
    _promote_value_for_previous_option && return

    local opts="--from --to --from-version --to-version --version --force --dockerhub --service -h --help"
    _promote_reply "$opts"
}

_promote_complete_plan() {
    _promote_value_for_previous_option && return

    local opts="--from --to --from-version --to-version --version --dockerhub --service -h --help"
    _promote_reply "$opts"
}

_promote_complete_build() {
    _promote_value_for_previous_option && return

    local opts="--next --major --minor --patch --bump --full --dockerhub --service --dev --retry -h --help"
    if [[ "$cur" == -* ]]; then
        _promote_reply "$opts"
    else
        _promote_reply "$opts $(_promote_services)"
    fi
}

_promote_complete_pull() {
    if [[ "$cur" == -* ]]; then
        _promote_reply "-h --help"
    else
        _promote_reply "$(_promote_services)"
    fi
}

_promote_complete_publish_next() {
    _promote_value_for_previous_option && return

    local opts="--major --minor --patch --bump --full --dockerhub --service -h --help"
    if [[ "$cur" == -* ]]; then
        _promote_reply "$opts"
    elif _promote_has_seen_word "$(_promote_stages)" 3; then
        _promote_reply "$opts"
    else
        _promote_reply "$(_promote_stages) $opts"
    fi
}

_promote_complete_publish() {
    if [ "${words[2]:-}" = "next" ]; then
        _promote_complete_publish_next
        return
    fi

    _promote_value_for_previous_option && return

    local opts="--build --dockerhub --service -h --help"
    if [ "$cword" -eq 2 ]; then
        _promote_reply "next $opts"
    else
        _promote_reply "$opts"
    fi
}

_promote_complete_republish() {
    _promote_value_for_previous_option && return

    local opts="--no-build --dockerhub --service --version -h --help"
    if [[ "$cur" == -* ]]; then
        _promote_reply "$opts"
    elif _promote_has_seen_word "$(_promote_stages)" 2; then
        _promote_reply "$opts"
    else
        _promote_reply "$(_promote_stages) $opts"
    fi
}

_promote_complete_status() {
    _promote_value_for_previous_option && return
    _promote_reply "--stage -h --help"
}

_promote_complete_stages() {
    _promote_value_for_previous_option && return

    local subcmd="${words[2]:-}"
    case "$subcmd" in
        "")
            _promote_reply "create add list ls remove delete rm -h --help"
            ;;
        create|add)
            if [[ "$cur" == -* ]]; then
                _promote_reply "--before --after -h --help"
            else
                _promote_reply "--before --after"
            fi
            ;;
        remove|delete|rm)
            if [[ "$cur" == -* ]]; then
                _promote_reply "-h --help"
            else
                _promote_reply "$(_promote_stages)"
            fi
            ;;
        list|ls)
            _promote_reply "-h --help"
            ;;
        *)
            if [ "$cword" -eq 2 ]; then
                _promote_reply "create add list ls remove delete rm -h --help"
            fi
            ;;
    esac
}

_promote_complete_normalize() {
    _promote_value_for_previous_option && return

    if [ "$cword" -eq 2 ]; then
        _promote_reply "image $(_promote_services) -h --help"
        return
    fi

    if [ "${words[2]:-}" = "image" ]; then
        if [[ "$cur" == -* ]]; then
            _promote_reply "--stage --all-stages --check --dry-run -h --help"
        else
            _promote_reply "--stage --all-stages --check --dry-run"
        fi
        return
    fi

    if [ "$cword" -eq 3 ]; then
        _promote_reply "$(_promote_stages)"
    elif [ "$cword" -eq 4 ]; then
        _promote_reply "$(_promote_versions)"
    fi
}

_promote_complete_auth() {
    local subcmd="${words[2]:-}"

    case "$subcmd" in
        "")
            _promote_reply "create copy setup list ls -h --help"
            ;;
        create)
            _promote_reply "-h --help"
            ;;
        copy)
            if [[ "$cur" == -* ]]; then
                _promote_reply "-h --help"
            else
                _promote_reply "$(_promote_auth_users)"
            fi
            ;;
        setup)
            _promote_reply "--force -h --help"
            ;;
        list|ls)
            _promote_reply "-h --help"
            ;;
        *)
            if [ "$cword" -eq 2 ]; then
                _promote_reply "create copy setup list ls -h --help"
            fi
            ;;
    esac
}

_promote_complete_init() {
    _promote_reply "--force --config-only -h --help"
}

_promote_complete_env() {
    local subcmd="${words[2]:-}"

    case "$subcmd" in
        "")
            _promote_reply "generate -h --help"
            ;;
        generate)
            if [[ "$prev" = "--force" ]]; then
                _promote_reply "$(_promote_envs)"
            elif [[ "$cur" == -* ]]; then
                _promote_reply "--force -h --help"
            elif [ "$cword" -gt 3 ]; then
                _promote_reply "--force -h --help"
            else
                _promote_reply "$(_promote_envs) --force"
            fi
            ;;
        *)
            if [ "$cword" -eq 2 ]; then
                _promote_reply "generate -h --help"
            fi
            ;;
    esac
}

_promote_complete_declare() {
    _promote_value_for_previous_option && return

    local kind="${words[2]:-}"
    case "$kind" in
        "")
            _promote_reply "secret -h --help"
            ;;
        secret)
            if [[ "$cur" == -* ]]; then
                _promote_reply "--type --length --force -h --help"
            elif [ "$cword" -gt 3 ]; then
                _promote_reply "--type --length --force -h --help"
            else
                _promote_reply "--type --length --force"
            fi
            ;;
        *)
            if [ "$cword" -eq 2 ]; then
                _promote_reply "secret -h --help"
            fi
            ;;
    esac
}

_promote_complete_run() {
    _promote_value_for_previous_option && return

    local modes="main deploy infra service all '*'"
    local opts="-d --detach --no-logs --build --dev --retry --force-recreate --no-deps --rm -v --volume -h --help"

    if [[ "$cur" == +* ]]; then
        _promote_reply "$(_promote_extra_compose_names)"
    elif [[ "$cur" == -* ]]; then
        _promote_reply "$opts"
    elif _promote_has_seen_word "$modes" 2; then
        _promote_reply "$(_promote_extra_compose_names) $opts"
    else
        _promote_reply "$modes $(_promote_extra_compose_names) $opts"
    fi
}

_promote_complete_stop() {
    _promote_value_for_previous_option && return

    local modes="main deploy infra service all '*'"
    local opts="-v --volumes -t --timeout -h --help"

    if [[ "$cur" == -* ]]; then
        _promote_reply "$opts"
    elif _promote_has_seen_word "$modes" 2; then
        _promote_reply "$opts"
    else
        _promote_reply "$modes $opts"
    fi
}

_promote_complete_check() {
    if [[ "$cur" == -* ]]; then
        _promote_reply "-h --help"
    else
        _promote_reply "docker env all -h --help"
    fi
}

_promote_complete_install() {
    local services="postgres mysql mariadb mongo mongodb redis minio nginx traefik rabbitmq kafka elasticsearch prometheus grafana"
    if [[ "$cur" == -* ]]; then
        _promote_reply "--list -h --help"
    else
        _promote_reply "$services --list"
    fi
}

_promote_complete_context() {
    case "${words[2]:-}" in
        "") _promote_reply "export serve -h --help" ;;
        export) _promote_reply "--bin --include-sensitive --online --verbose -h --help" ;;
        serve) _promote_reply "--host --port --tunnel -h --help" ;;
    esac
}

_promote() {
    local cur prev words cword
    _promote_init_completion || return

    if _promote_value_for_previous_option; then
        return
    fi

    if [ "$cword" -le 1 ]; then
        _promote_complete_root
        return
    fi

    case "${words[1]}" in
        init)
            _promote_complete_init
            ;;
        plan|execute|exec)
            _promote_complete_plan
            ;;
        stage|promote)
            _promote_complete_promotion
            ;;
        publish|main)
            _promote_complete_publish
            ;;
        republish)
            _promote_complete_republish
            ;;
        build)
            _promote_complete_build
            ;;
        pull)
            _promote_complete_pull
            ;;
        downgrade)
            _promote_complete_plan
            ;;
        status)
            _promote_complete_status
            ;;
        stages)
            _promote_complete_stages
            ;;
        normalize)
            _promote_complete_normalize
            ;;
        auth)
            _promote_complete_auth
            ;;
        env)
            _promote_complete_env
            ;;
        declare)
            _promote_complete_declare
            ;;
        run)
            _promote_complete_run
            ;;
        stop)
            _promote_complete_stop
            ;;
        check)
            _promote_complete_check
            ;;
        install)
            _promote_complete_install
            ;;
        context)
            _promote_complete_context
            ;;
        help|-h|--help)
            _promote_complete_root
            ;;
        *)
            _promote_complete_root
            ;;
    esac
}

_promote_completion_file="${BASH_SOURCE[0]}"
_promote_completion_dir="$(cd "$(dirname "$_promote_completion_file")" 2>/dev/null && pwd)"

complete -F _promote promote
complete -F _promote bin/promote
complete -F _promote ./bin/promote

if [ -n "$_promote_completion_dir" ]; then
    complete -F _promote "${_promote_completion_dir}/promote"
fi

unset _promote_completion_file _promote_completion_dir
