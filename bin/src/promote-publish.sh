#!/bin/bash
# promote-publish.sh - Publish and republish commands

cmd_publish() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_publish_help
        exit 0
    fi

    # Handle subcommand
    if [[ "$1" == "next" ]]; then
        shift
        cmd_publish_next "$@"
        return
    fi

    # Ensure Docker context exists
    ensure_docker_context

    local do_build=false
    local target_services=()

    while [[ $# -gt 0 ]]; do
        case $1 in
            --build)
                do_build=true
                shift
                ;;
            --dockerhub)
                set_dockerhub_override "$2" || exit 1
                shift 2
                ;;
            --service)
                target_services+=("$2")
                shift 2
                ;;
            *)
                log_error "Unknown option: $1"
                exit 1
                ;;
        esac
    done

    # Build images if --build flag is set
    if [ "$do_build" = true ]; then
        log_step "Building" "images before publishing..."
        if [ ${#target_services[@]} -gt 0 ]; then
            cmd_build --service "${target_services[@]}"
        else
            cmd_build
        fi
        if [ $? -ne 0 ]; then
            log_error "Build failed. Aborting publish."
            exit 1
        fi
    fi

    log_step "Publishing" "main images to remote..."

    # Get compose JSON for main stage
    local compose_json
    compose_json=$(get_compose_json "${VERSION:-v1.0.0}" "main")

    if [ -z "$compose_json" ]; then
        log_error "Could not get compose config for main stage"
        exit 1
    fi

    # Get services with build
    local services
    services=$(get_build_services "$compose_json")

    if [ -z "$services" ]; then
        log_info "No services with build configuration found"
        exit 0
    fi

    for service in $services; do
        # Skip if target services specified and this service is not in the list
        if [ ${#target_services[@]} -gt 0 ]; then
            local skip=true
            for target in "${target_services[@]}"; do
                if [ "$service" = "$target" ]; then
                    skip=false
                    break
                fi
            done
            if [ "$skip" = true ]; then
                log_info "Skipping $service (not in target services list)"
                continue
            fi
        fi

        local img
        img=$(get_service_image "$compose_json" "$service")

        if [ "$img" = "null" ] || [ -z "$img" ]; then
            log_error "$service: No image defined"
            continue
        fi

        # Check if image exists locally
        if ! docker image inspect "$img" &>/dev/null; then
            log_error "$service: Image not found locally - $img"
            continue
        fi

        # Check if image exists remotely - always skip if exists
        if image_exists_remote "$img"; then
            log_info "$service: Already exists remotely - skipping (use 'republish' to overwrite)"
            continue
        fi

        log_info "Publishing $service with latest tag..."
        if tag_and_push_with_latest "$img"; then
            log_success "$service: Published successfully (versioned + latest)"

            # Get build context and create git tags (versioned + latest)
            local build_context
            build_context=$(echo "$compose_json" | jq -r ".services.\"$service\".build.context // \"\"")

            if [ -n "$build_context" ]; then
                if [[ "$build_context" != /* ]]; then
                    build_context="${DEPLOY_HOME}/${build_context}"
                fi

                if [ -d "$build_context" ]; then
                    # Extract tag name from image
                    local tag_name
                    tag_name=$(echo "$img" | sed 's|.*/||' | sed 's/.*://')
                    if [ -n "$tag_name" ]; then
                        create_git_tags_with_latest "$tag_name" "$build_context"
                    fi
                fi
            fi
        else
            log_error "$service: Publish failed"
        fi
    done

    push_git_tags
    log_success "Publish completed"
}

# ============================================================================
# REPUBLISH COMMAND
# ============================================================================

cmd_republish() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_republish_help
        exit 0
    fi

    # Ensure Docker context exists
    ensure_docker_context

    local do_build=true
    local target_services=()
    local version=""
    local target_stage=""

    # Check if first argument is a stage (not a flag)
    if [ -n "${1:-}" ] && [[ ! "$1" =~ ^- ]]; then
        target_stage="$1"
        shift
    fi

    while [[ $# -gt 0 ]]; do
        case $1 in
            --build)
                # Build is now default, --build kept for compatibility
                do_build=true
                shift
                ;;
            --no-build)
                do_build=false
                shift
                ;;
            --dockerhub)
                set_dockerhub_override "$2" || exit 1
                shift 2
                ;;
            --service)
                target_services+=("$2")
                shift 2
                ;;
            --version)
                version="$2"
                shift 2
                ;;
            *)
                log_error "Unknown option: $1"
                exit 1
                ;;
        esac
    done

    # Set VERSION if specified
    if [ -n "$version" ]; then
        export VERSION="$version"
    fi

    # Warn about rate limits if not authenticated
    warn_rate_limits

    # Inform about throttling
    log_info "Using API throttling (2s min interval) to avoid Docker Hub abuse rate limits"

    # Build images by default (use --no-build to skip)
    if [ "$do_build" = true ]; then
        log_step "Building" "images before republishing..."
        if [ ${#target_services[@]} -gt 0 ]; then
            cmd_build --service "${target_services[@]}"
        else
            cmd_build
        fi
        if [ $? -ne 0 ]; then
            log_error "Build failed. Aborting republish."
            exit 1
        fi
    fi

    log_step "Republishing" "main images to remote (overwriting if exists)..."

    # Get compose JSON for main stage
    local compose_json
    compose_json=$(get_compose_json "${VERSION:-v1.0.0}" "main")

    if [ -z "$compose_json" ]; then
        log_error "Could not get compose config for main stage"
        exit 1
    fi

    # Get services with build
    local services
    services=$(get_build_services "$compose_json")

    if [ -z "$services" ]; then
        log_info "No services with build configuration found"
        exit 0
    fi

    local service_count=0
    for service in $services; do
        # Add delay between services (after first one)
        if [ $service_count -gt 0 ]; then
            sleep 3
        fi
        service_count=$((service_count + 1))

        # Skip if target services specified and this service is not in the list
        if [ ${#target_services[@]} -gt 0 ]; then
            local skip=true
            for target in "${target_services[@]}"; do
                if [ "$service" = "$target" ]; then
                    skip=false
                    break
                fi
            done
            if [ "$skip" = true ]; then
                log_info "Skipping $service (not in target services list)"
                continue
            fi
        fi

        local img
        img=$(get_service_image "$compose_json" "$service")

        if [ "$img" = "null" ] || [ -z "$img" ]; then
            log_error "$service: No image defined"
            continue
        fi

        # Check if image exists locally
        if ! docker image inspect "$img" &>/dev/null; then
            log_error "$service: Image not found locally - $img"
            continue
        fi

        # Check if image exists remotely and warn
        if image_exists_remote "$img"; then
            log_warning "$service: Already exists remotely - will be overwritten"
        fi

        log_info "Republishing $service with latest tag..."
        if tag_and_push_with_latest "$img"; then
            log_success "$service: Republished successfully (versioned + latest)"

            # Get build context and create git tags (versioned + latest)
            local build_context
            build_context=$(echo "$compose_json" | jq -r ".services.\"$service\".build.context // \"\"")

            if [ -n "$build_context" ]; then
                if [[ "$build_context" != /* ]]; then
                    build_context="${DEPLOY_HOME}/${build_context}"
                fi

                if [ -d "$build_context" ]; then
                    # Extract tag name from image
                    local tag_name
                    tag_name=$(echo "$img" | sed 's|.*/||' | sed 's/.*://')
                    if [ -n "$tag_name" ]; then
                        create_git_tags_with_latest "$tag_name" "$build_context"
                    fi
                fi
            fi
        else
            log_error "$service: Republish failed"
        fi
    done

    push_git_tags
    log_success "Republish completed"

    # If target stage is specified, wait for Docker Hub propagation and rate limit reset
    if [ -n "$target_stage" ]; then
        local auth_status
        auth_status=$(check_docker_auth)

        if [ "$auth_status" = "unauthenticated" ]; then
            log_info "Waiting 90s for Docker Hub rate limit reset (unauthenticated)..."
            sleep 90
        else
            log_info "Waiting 45s for Docker Hub to propagate images..."
            sleep 45
        fi
    fi

    # If target stage is specified, promote from main to that stage
    if [ -n "$target_stage" ]; then
        # Cannot promote to main
        if [ "$target_stage" = "main" ]; then
            log_error "Cannot republish to 'main' - it's the source stage"
            log_info "'republish <stage>' is for republishing and promoting from main to other stages"
            exit 1
        fi

        validate_stage "$target_stage"

        log_step "Promoting" "from main to $target_stage"
        # Don't pass version flags - let cmd_stage use the current VERSION
        # This avoids the validation that requires from-version != to-version
        if [ ${#target_services[@]} -gt 0 ]; then
            cmd_stage --from main --to "$target_stage" --service "${target_services[@]}"
        else
            cmd_stage --from main --to "$target_stage"
        fi

        if [ $? -ne 0 ]; then
            log_error "Promotion failed"
            exit 1
        fi

        log_success "Republish and promotion completed: main -> $target_stage"
    fi
}

# ============================================================================
# PUBLISH NEXT COMMAND
# ============================================================================

cmd_publish_next() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_next_help
        exit 0
    fi

    # Ensure Docker context exists
    ensure_docker_context

    local target_stage=""
    local target_services=""
    local inc_major="false"
    local inc_minor="false"
    local inc_patch="false"

    # Check if first argument is a stage (not a flag) or empty
    if [ -n "${1:-}" ] && [[ ! "$1" =~ ^- ]]; then
        target_stage="$1"
        shift

        # Cannot promote to main
        if [ "$target_stage" = "main" ]; then
            log_error "Cannot promote to 'main' - it's the source stage"
            log_info "'publish next <stage>' is for promoting from main to other stages (dev, staging, etc.)"
            log_info "Use 'bin/promote publish next' without stage to just publish to main without promotion"
            exit 1
        fi
    fi

    # Parse version flags
    while [[ $# -gt 0 ]]; do
        case $1 in
            --major)
                inc_major="true"
                shift
                ;;
            --minor)
                inc_minor="true"
                shift
                ;;
            --patch)
                inc_patch="true"
                shift
                ;;
            --bump)
                inc_major="true"
                inc_minor="true"
                shift
                ;;
            --full)
                inc_major="true"
                inc_minor="true"
                inc_patch="true"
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

    # Default to patch if no version flag specified
    if [ "$inc_major" = "false" ] && [ "$inc_minor" = "false" ] && [ "$inc_patch" = "false" ]; then
        inc_patch="true"
    fi

    # Validate stage only if specified
    if [ -n "$target_stage" ]; then
        validate_stage "$target_stage"
    fi

    # Read current version
    local current_version new_version
    current_version=$(get_current_version)
    log_info "Current version: $current_version"

    if [ "${PROMOTE_FANOUT_SKIP_VERSION_INCREMENT:-}" = "1" ]; then
        new_version="$current_version"
        log_info "Reusing version $new_version for this Docker Hub account"
    else
        # Increment version
        new_version=$(increment_version "$current_version" "$inc_major" "$inc_minor" "$inc_patch")
        log_info "New version: $new_version"

        # Update VERSION file
        set_version "$new_version"
        log_success "VERSION file updated to $new_version"
    fi

    # Export new version for subsequent commands
    export VERSION="$new_version"

    # Step 1: Build
    log_step "Step 1" "Building images with version $new_version"
    if [ -n "$target_services" ]; then
        cmd_build $target_services
    else
        cmd_build
    fi

    if [ $? -ne 0 ]; then
        log_error "Build failed. Aborting promotion."
        set_version "$current_version"
        log_warning "VERSION reverted to $current_version"
        exit 1
    fi

    # Step 2: Publish images to remote registry
    log_step "Step 2" "Publishing main images to remote"

    # Check Docker authentication
    local auth_status
    auth_status=$(check_docker_auth)
    if [ "$auth_status" = "unauthenticated" ]; then
        log_error "Not authenticated with Docker Hub"
        log_info "Please run: docker login"
        set_version "$current_version"
        log_warning "VERSION reverted to $current_version"
        exit 1
    fi

    # Get compose JSON for main stage
    local compose_json
    compose_json=$(get_compose_json "$new_version" "main")

    if [ -z "$compose_json" ]; then
        log_error "Could not get compose config for main stage"
        set_version "$current_version"
        log_warning "VERSION reverted to $current_version"
        exit 1
    fi

    # Get services with build
    local services
    services=$(get_build_services "$compose_json")

    if [ -z "$services" ]; then
        log_info "No services with build configuration found"
    else
        # Use API throttling for Docker Hub
        log_info "Using API throttling (2s min interval) to avoid Docker Hub abuse rate limits"

        local publish_failed=false
        for service in $services; do
            # Skip if target services specified and this service is not in the list
            if [ -n "$target_services" ]; then
                local skip=true
                for target in $target_services; do
                    if [ "$service" = "$target" ]; then
                        skip=false
                        break
                    fi
                done
                if [ "$skip" = true ]; then
                    log_info "Skipping $service (not in target services list)"
                    continue
                fi
            fi

            local img
            img=$(get_service_image "$compose_json" "$service")

            if [ "$img" = "null" ] || [ -z "$img" ]; then
                log_error "$service: No image defined"
                publish_failed=true
                continue
            fi

            log_info "Publishing $service with latest tag..."

            # Tag as latest
            local img_latest
            img_latest=$(get_latest_image_name "$img")
            log_info "Tagging $img as latest..."
            if docker --config "$PROMOTE_DOCKER_CONFIG" tag "$img" "$img_latest" 2>/dev/null; then
                log_success "Tagged as latest: $img_latest"
            else
                log_warning "Failed to tag as latest (non-critical)"
            fi

            # Push versioned image
            log_info "Pushing versioned image: $img"
            if docker --config "$PROMOTE_DOCKER_CONFIG" push "$img" 2>&1; then
                log_success "Pushed versioned: $img"
            else
                log_error "Failed to push versioned: $img"
                publish_failed=true
                continue
            fi

            # Push latest image
            log_info "Pushing latest image: $img_latest"
            if docker --config "$PROMOTE_DOCKER_CONFIG" push "$img_latest" 2>&1; then
                log_success "Pushed latest: $img_latest"
            else
                log_warning "Failed to push latest (non-critical)"
            fi

            log_success "$service: Published successfully (versioned + latest)"

            # Create git tags in submodule
            local build_context
            build_context=$(echo "$compose_json" | jq -r ".services.\"$service\".build.context // \"\"")

            if [ -n "$build_context" ]; then
                if [[ "$build_context" != /* ]]; then
                    build_context="${DEPLOY_HOME}/${build_context}"
                fi

                if [ -d "$build_context" ]; then
                    local tag_name
                    tag_name=$(echo "$img" | sed 's|.*/||' | sed 's/.*://')
                    if [ -n "$tag_name" ]; then
                        create_git_tags_with_latest "$tag_name" "$build_context"
                    fi
                fi
            fi

            # Throttle between services
            sleep 2
        done

        # Push git tags to remote
        push_git_tags

        if [ "$publish_failed" = true ]; then
            log_error "Some services failed to publish"
            set_version "$current_version"
            log_warning "VERSION reverted to $current_version"
            exit 1
        fi

        log_success "Publish completed"
    fi

    # Step 3: Promote (only if target stage specified)
    if [ -n "$target_stage" ]; then
        log_step "Step 3" "Promoting from main to $target_stage"
        if [ -n "$target_services" ]; then
            cmd_stage --from main --to "$target_stage" --from-version "$new_version" --to-version "$new_version" --service $target_services
        else
            cmd_stage --from main --to "$target_stage" --from-version "$new_version" --to-version "$new_version"
        fi

        if [ $? -ne 0 ]; then
            log_error "Promotion failed. VERSION remains at $new_version."
            exit 1
        fi

        log_header "Next promotion completed successfully!"
        log_info "Version: $current_version -> $new_version"
        log_info "Target stage: $target_stage"
    else
        log_header "Publish next completed successfully!"
        log_info "Version: $current_version -> $new_version"
        log_info "Published to main only (no promotion stage specified)"
    fi
}
# Part 2 of promote-commands.sh - Build, Pull, Status, Downgrade, Normalize commands

# ============================================================================
# BUILD COMMAND
# ============================================================================
