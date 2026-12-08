#!/bin/bash
# promote-build.sh - Build, pull and status commands

cmd_build() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_build_help
        exit 0
    fi

    local target_services=()
    local inc_major="false"
    local inc_minor="false"
    local inc_patch="false"
    local do_increment=false
    local dockerfile=""
    local max_attempts="20"

    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --next)
                do_increment=true
                shift
                ;;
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
            --dev)
                dockerfile="dev.dockerfile"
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
            --retry)
                max_attempts="$2"
                shift 2
                ;;
            *)
                target_services+=("$1")
                shift
                ;;
        esac
    done

    # Increment version if --next is specified
    if [ "$do_increment" = true ] && [ "${PROMOTE_FANOUT_SKIP_VERSION_INCREMENT:-}" != "1" ]; then
        if [ "$inc_major" = "false" ] && [ "$inc_minor" = "false" ] && [ "$inc_patch" = "false" ]; then
            inc_patch="true"
        fi

        local current_version new_version
        current_version=$(get_current_version)
        log_info "Current version: $current_version"

        new_version=$(increment_version "$current_version" "$inc_major" "$inc_minor" "$inc_patch")
        log_info "New version: $new_version"

        set_version "$new_version"
        log_success "VERSION file updated to $new_version"
        export VERSION="$new_version"
    elif [ "$do_increment" = true ]; then
        export VERSION="$(get_current_version)"
        log_info "Reusing version $VERSION for this Docker Hub account"
    fi

    # Ensure Docker context exists
    ensure_docker_context
    require_docker_daemon || exit 1

    # Prepare build contexts
    prepare_build_contexts

    # Enable buildkit
    export DOCKER_BUILDKIT=1
    export COMPOSE_DOCKER_CLI_BUILD=1
    export VERSION="${VERSION:-v1.0.0}"

    # Set DOCKERFILE if --dev is specified
    if [ -n "$dockerfile" ]; then
        export DOCKERFILE="$dockerfile"
        log_info "Building with DOCKERFILE: $DOCKERFILE"
    fi

    log_info "Building with VERSION: $VERSION"

    # Get services to build - only those with build context
    if [[ ${#target_services[@]} -eq 0 ]]; then
        # Get all services and filter those with build context
        local all_services
        all_services=$(VERSION="${VERSION:-v1.0.0}" docker --config "$PROMOTE_DOCKER_CONFIG" compose \
            -p "${PROJECT}" \
            --env-file "${USING_ENV}" \
            --profile "${PROFILE}" \
            "${COMPOSE_FILES[@]}" \
            config --format json 2>/dev/null)
        
        # Parse JSON to find services with build context
        SERVICES=()
        while IFS= read -r service; do
            [ -z "$service" ] && continue
            SERVICES+=("$service")
        done < <(echo "$all_services" | jq -r '.services | to_entries | .[] | select(.value.build != null) | .key')
    else
        SERVICES=("${target_services[@]}")
    fi

    # Build services concurrently (BuildKit shares its cache across jobs).
    # PROMOTE_BUILD_JOBS=1 restores the previous sequential behaviour.
    if ! build_services_parallel "${PROMOTE_BUILD_JOBS:-3}" "$max_attempts" "${SERVICES[@]}"; then
        exit 1
    fi

    log_success "Build completed successfully"

    # Show image report
    log_header "Built Images"
    local built_images=()
    for service in "${SERVICES[@]}"; do
        # Build image name from environment variables
        local image_name="${DOCKERHUB}/private:${PROJECT}-${service}-${STAGE}-${VERSION}"
        log_info "  $service: $image_name"
        built_images+=("$image_name")
    done
}

# ============================================================================
# PULL COMMAND
# ============================================================================

cmd_pull() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_pull_help
        exit 0
    fi

    local target_services=("$@")

    # Ensure Docker context exists
    ensure_docker_context
    require_docker_daemon || exit 1

    log_step "Pulling" "images from remote..."

    if [[ ${#target_services[@]} -eq 0 ]]; then
        VERSION="${VERSION:-v1.0.0}" docker --config "$PROMOTE_DOCKER_CONFIG" compose \
            -p "${PROJECT}" \
            --env-file "${USING_ENV}" \
            --profile "${PROFILE}" \
            "${COMPOSE_FILES[@]}" \
            pull
    else
        for service in "${target_services[@]}"; do
            log_info "Pulling service: $service"
            VERSION="${VERSION:-v1.0.0}" docker --config "$PROMOTE_DOCKER_CONFIG" compose \
                -p "${PROJECT}" \
                --env-file "${USING_ENV}" \
                --profile "${PROFILE}" \
                "${COMPOSE_FILES[@]}" \
                pull "$service"
        done
    fi

    log_success "Pull completed"
}

# ============================================================================
# STATUS COMMAND
# ============================================================================

cmd_status() {
    local target_stage=""

    while [[ $# -gt 0 ]]; do
        case $1 in
            --stage)
                target_stage="$2"
                shift 2
                ;;
            *)
                log_error "Unknown option: $1"
                exit 1
                ;;
        esac
    done

    ensure_stages_file

    # Ensure Docker context exists
    ensure_docker_context

    local stages_to_check=()
    if [ -n "$target_stage" ]; then
        validate_stage "$target_stage"
        stages_to_check=("$target_stage")
    else
        while IFS= read -r stage; do
            [ -z "$stage" ] && continue
            stages_to_check+=("$stage")
        done < "$STAGES_FILE"
    fi

    log_header "Docker Image Tags Status"

    for stage in "${stages_to_check[@]}"; do
        echo "🔶 Stage: $stage"
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

        local compose_json
        compose_json=$(get_compose_json "${VERSION:-v1.0.0}" "$stage")

        if [ -z "$compose_json" ]; then
            log_warning "Could not get compose config for stage '$stage'"
            echo ""
            continue
        fi

        local services
        services=$(get_build_services "$compose_json")

        if [ -z "$services" ]; then
            log_info "No services with build configuration found"
            echo ""
            continue
        fi

        for service in $services; do
            local img
            img=$(get_service_image "$compose_json" "$service")

            if [ "$img" = "null" ] || [ -z "$img" ]; then
                echo "   📦 $service: ❌ No image defined"
                continue
            fi

            # Check local image status
            local local_exists=false
            local created size size_human local_digest
            if docker image inspect "$img" &>/dev/null; then
                local_exists=true
                created=$(docker image inspect "$img" --format '{{.Created}}' 2>/dev/null)
                size=$(docker image inspect "$img" --format '{{.Size}}' 2>/dev/null)
                size_human=$(numfmt --to=iec-i --suffix=B "$size" 2>/dev/null || echo "$size bytes")
                local_digest=$(get_local_image_digest "$img")
            fi

            # Check remote image status
            local remote_digest
            remote_digest=$(get_remote_image_digest "$img")

            # Determine status based on local/remote existence and digest match
            if [ "$local_exists" = true ] && [ -n "$remote_digest" ]; then
                # Both local and remote exist
                if [ "$local_digest" = "$remote_digest" ]; then
                    echo "   📦 $service: ✅ SYNCED (local = remote)"
                else
                    echo "   📦 $service: ⚠️  DIFFERENT (local ≠ remote)"
                fi
                echo "      Image: $img"
                echo "      Created: $created"
                echo "      Size: $size_human"
                echo "      Local digest:  sha256:${local_digest:0:16}..."
                echo "      Remote digest: sha256:${remote_digest:0:16}..."
            elif [ "$local_exists" = true ]; then
                # Only local exists
                echo "   📦 $service: 📍 LOCAL ONLY (not published)"
                echo "      Image: $img"
                echo "      Created: $created"
                echo "      Size: $size_human"
                echo "      Local digest: sha256:${local_digest:0:16}..."
            elif [ -n "$remote_digest" ]; then
                # Only remote exists
                echo "   📦 $service: ☁️  REMOTE ONLY (pull to get locally)"
                echo "      Image: $img"
                echo "      Remote digest: sha256:${remote_digest:0:16}..."
            else
                # Neither exists
                echo "   📦 $service: ❌ NOT FOUND"
                echo "      Image: $img"
            fi
            echo ""
        done
    done

    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
}

# ============================================================================
# INIT COMMAND
# ============================================================================
