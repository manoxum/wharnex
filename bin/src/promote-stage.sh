#!/bin/bash
# promote-stage.sh - Stage promotion and downgrade commands

# ============================================================================
# STAGE/PROMOTE COMMAND
# ============================================================================

cmd_stage() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_stage_help
        exit 0
    fi

    local from_stage=""
    local to_stage=""
    local from_version=""
    local to_version=""
    local version=""
    local force=false
    local target_services=""

    while [[ $# -gt 0 ]]; do
        case $1 in
            --from)
                from_stage="$2"
                shift 2
                ;;
            --to)
                to_stage="$2"
                shift 2
                ;;
            --from-version)
                from_version="$2"
                shift 2
                ;;
            --to-version)
                to_version="$2"
                shift 2
                ;;
            --version)
                version="$2"
                shift 2
                ;;
            --force)
                force=true
                shift
                ;;
            --dockerhub)
                set_dockerhub_override "$2" || exit 1
                shift 2
                ;;
            --service)
                target_services="$target_services $2"
                shift 2
                ;;
            *)
                log_error "Unknown option: $1"
                exit 1
                ;;
        esac
    done

    target_services="${target_services# }"

    # Ensure Docker context exists
    ensure_docker_context

    # Resolve version flags using the new logic
    local resolved_versions
    resolved_versions=$(resolve_version_flags "$from_version" "$to_version" "$version")
    read -r from_version to_version <<< "$resolved_versions"

    # Auto-detect target stage if not specified
    if [ -z "$from_stage" ] && [ -z "$to_stage" ]; then
        from_stage="${STAGE:-main}"
        to_stage=$(get_next_stage "$from_stage")
        if [ -z "$to_stage" ]; then
            log_error "Cannot auto-detect target stage. '$from_stage' is the last stage in hierarchy."
            exit 1
        fi
    fi

    log_info "Promotion chain to: $to_stage"
    [ -n "$from_stage" ] && log_info "Starting from: $from_stage (user specified)"
    log_info "From version: ${from_version:-(current) ${VERSION:-v1.0.0}}"
    log_info "To version: ${to_version:-(current) ${VERSION:-v1.0.0}}"
    [ -n "$target_services" ] && log_info "Services: $target_services (user specified)"

    # Rule 2.4: Validate that from-version has been published (if different from to-version)
    if [ -n "$from_version" ] && [ "$from_version" != "$to_version" ] && [ -n "$from_stage" ]; then
        if ! version_published "$from_version" "$from_stage"; then
            log_error "Version $from_version has not been published to stage $from_stage"
            log_info "Please publish this version first before promoting from it"
            exit 1
        fi
    fi

    # Find the last published stage to determine where to start.
    # Skip the remote check when --from is explicitly given — it would be overridden anyway.
    local last_published
    if [ -n "$from_stage" ]; then
        last_published="$from_stage"
    else
        last_published=$(find_last_published_stage "$to_stage")

        if [ -z "$last_published" ]; then
            log_info "No published images found. Starting from main..."
            last_published="main"
            log_info "Publishing main images..."
            cmd_republish
        else
            log_info "Last published stage: $last_published"
        fi
    fi

    # Execute promotion chain
    execute_promotion_chain "$last_published" "$to_stage" "$from_version" "$to_version" "$target_services"
}

# ============================================================================
# DOWNGRADE COMMAND
# ============================================================================

cmd_downgrade() {
    local from_stage=""
    local to_stage=""
    local from_version=""
    local to_version=""
    local version=""

    while [[ $# -gt 0 ]]; do
        case $1 in
            --from)
                from_stage="$2"
                shift 2
                ;;
            --to)
                to_stage="$2"
                shift 2
                ;;
            --from-version)
                from_version="$2"
                shift 2
                ;;
            --to-version)
                to_version="$2"
                shift 2
                ;;
            --version)
                version="$2"
                shift 2
                ;;
            --dockerhub)
                set_dockerhub_override "$2" || exit 1
                shift 2
                ;;
            *)
                log_error "Unknown option: $1"
                exit 1
                ;;
        esac
    done

    # Ensure Docker context exists
    ensure_docker_context

    # Resolve version flags using the new logic
    local resolved_versions
    resolved_versions=$(resolve_version_flags "$from_version" "$to_version" "$version")
    read -r from_version to_version <<< "$resolved_versions"

    # Auto-detect stages if not specified (reverse direction)
    if [ -z "$from_stage" ] && [ -z "$to_stage" ]; then
        from_stage="${STAGE:-main}"
        to_stage=$(get_previous_stage "$from_stage")
        if [ -z "$to_stage" ]; then
            log_error "Cannot auto-detect target stage. '$from_stage' is the first stage in hierarchy."
            exit 1
        fi
    elif [ -z "$from_stage" ]; then
        from_stage=$(get_next_stage "$to_stage")
        if [ -z "$from_stage" ]; then
            log_error "Cannot auto-detect source stage. '$to_stage' is the last stage in hierarchy."
            exit 1
        fi
    elif [ -z "$to_stage" ]; then
        to_stage=$(get_previous_stage "$from_stage")
        if [ -z "$to_stage" ]; then
            log_error "Cannot auto-detect target stage. '$from_stage' is the first stage in hierarchy."
            exit 1
        fi
    fi

    # Rule 2.4: Validate that from-version has been published (if different from to-version)
    if [ -n "$from_version" ] && [ "$from_version" != "$to_version" ] && [ -n "$from_stage" ]; then
        if ! version_published "$from_version" "$from_stage"; then
            log_error "Version $from_version has not been published to stage $from_stage"
            log_info "Please publish this version first before downgrading from it"
            exit 1
        fi
    fi

    execute_downgrade "$from_stage" "$to_stage" "$from_version" "$to_version"
}

# ============================================================================
# STAGES COMMAND HANDLER
# ============================================================================

handle_stages() {
    case "${1:-}" in
        create|add)
            shift
            cmd_stages_create "$@"
            ;;
        list|ls)
            cmd_stages_list
            ;;
        remove|delete|rm)
            shift
            cmd_stages_remove "$@"
            ;;
        *)
            log_error "Unknown stages command: ${1:-}"
            show_usage
            exit 1
            ;;
    esac
}

# ============================================================================
# NORMALIZE COMMAND
# ============================================================================
