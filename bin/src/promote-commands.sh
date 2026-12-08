#!/bin/bash
# promote-commands.sh - Core command implementations (plan, normalize)

# ============================================================================
# PLAN COMMAND
# ============================================================================

cmd_plan() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_plan_help
        exit 0
    fi

    local from_stage=""
    local to_stage=""
    local from_version=""
    local to_version=""
    local version=""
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

    # Trim leading space from target_services
    target_services="${target_services# }"

    # Resolve version flags using the new logic
    local resolved_versions
    resolved_versions=$(resolve_version_flags "$from_version" "$to_version" "$version")
    read -r from_version to_version <<< "$resolved_versions"

    # Auto-detect stages if not specified
    if [ -z "$from_stage" ] && [ -z "$to_stage" ]; then
        from_stage="${STAGE:-main}"
        to_stage=$(get_next_stage "$from_stage")
        if [ -z "$to_stage" ]; then
            log_error "Cannot auto-detect target stage. '$from_stage' is the last stage in hierarchy."
            log_info "Use --to to specify target stage explicitly."
            exit 1
        fi
    elif [ -z "$from_stage" ]; then
        from_stage=$(get_previous_stage "$to_stage")
        if [ -z "$from_stage" ]; then
            log_error "Cannot auto-detect source stage. '$to_stage' is the first stage in hierarchy."
            log_info "Use --from to specify source stage explicitly."
            exit 1
        fi
    elif [ -z "$to_stage" ]; then
        to_stage=$(get_next_stage "$from_stage")
        if [ -z "$to_stage" ]; then
            log_error "Cannot auto-detect target stage. '$from_stage' is the last stage in hierarchy."
            log_info "Use --to to specify target stage explicitly."
            exit 1
        fi
    fi

    log_info "Promotion: $from_stage -> $to_stage"
    [ -n "$from_version" ] && log_info "From version: $from_version"
    [ -n "$to_version" ] && log_info "To version: $to_version"
    [ -n "$target_services" ] && log_info "Services: $target_services"

    # Rule 2.4: Validate that from-version has been published
    if [ -n "$from_version" ] && [ "$from_version" != "$to_version" ]; then
        if ! version_published "$from_version" "$from_stage"; then
            log_error "Version $from_version has not been published to stage $from_stage"
            log_info "Please publish this version first before promoting from it"
            exit 1
        fi
    fi

    generate_plan "$from_stage" "$to_stage" "$from_version" "$to_version" "$target_services"
}

# ============================================================================
# NORMALIZE COMMAND
# ============================================================================

cmd_normalize() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_normalize_help
        exit 0
    fi

    local service_name="${1:-}"
    local stage="${2:-${STAGE:-main}}"
    local version="${3:-${VERSION:-v1.0.0}}"

    if [ -z "$service_name" ]; then
        log_error "Service name required"
        log_info "Usage: bin/promote normalize <service-name> [stage] [version]"
        exit 1
    fi

    local normalized
    normalized=$(get_normalized_image_name "${PROJECT}" "$service_name" "$stage" "$version")
    log_info "Normalized image name for '$service_name':"
    echo "$normalized"
}
