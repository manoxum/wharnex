#!/bin/bash
# promote-exec.sh - Execution logic for promotion

# ============================================================================
# REMOTE ALIAS OPERATIONS
# ============================================================================

# Create remote alias for an image with retry
create_remote_alias() {
    local img_src="$1"
    local img_dest="$2"
    local max_attempts="${3:-20}"
    local wait_time="${4:-5}"

    log_info "Creating alias: $img_src -> $img_dest"

    local attempt=0
    local result=1
    local is_rate_limit=false

    while [ $attempt -lt $max_attempts ] && [ $result -ne 0 ]; do
        if [ $attempt -gt 0 ]; then
            log_info "Retrying in ${wait_time}s (attempt $attempt/$max_attempts)..."
            # Show progress dots during wait
            for ((i=0; i<wait_time; i++)); do
                echo -n "."
                sleep 1
            done
            echo ""
            # Exponential backoff: double the wait time, max 60s
            wait_time=$((wait_time * 2))
            if [ $wait_time -gt 60 ]; then
                wait_time=60
            fi
        fi

        # Throttle to avoid abuse rate limit
        throttle_docker_api

        # Use timeout with signal kill to ensure process termination
        local error_output
        error_output=$(timeout -s KILL 60 docker --config "$PROMOTE_DOCKER_CONFIG" buildx imagetools create --tag "$img_dest" "$img_src" 2>&1)
        result=$?
        attempt=$((attempt + 1))

        # Check result
        if [ $result -eq 0 ]; then
            # Success!
            break
        fi

        # Check if it's a rate limit error
        if echo "$error_output" | grep -q "429\|Too Many Requests\|rate limit"; then
            is_rate_limit=true
            log_warning "Rate limit hit - waiting longer..."
            # Force longer wait for rate limit
            wait_time=$((wait_time + 30))
            if [ $wait_time -gt 120 ]; then
                wait_time=120
            fi
        elif [ $result -eq 124 ]; then
            log_warning "Command timed out after 60s"
        elif [ $result -ne 0 ]; then
            # Show error on first failure
            if [ $attempt -eq 1 ] && [ -n "$error_output" ]; then
                log_info "Error: $error_output"
            fi
        fi
    done

    # After success, add small delay to avoid rate limiting next operation
    if [ $result -eq 0 ] && [ "$is_rate_limit" = true ]; then
        sleep 2
    fi

    return $result
}

# ============================================================================
# PROMOTION EXECUTION
# ============================================================================

# Execute a single promotion step between two stages
execute_promotion_step() {
    local from_stage="$1"
    local to_stage="$2"
    local from_version="${3:-${VERSION:-v1.0.0}}"
    local to_version="${4:-${VERSION:-v1.0.0}}"
    local target_services="${5:-}"

    local step_success=0
    local step_failure=0

    # All diagnostic output goes to stderr; only "step_success step_failure" goes to stdout
    {
        log_step "Promoting" "$from_stage -> $to_stage"

        # Generate plan for this step
        generate_plan "$from_stage" "$to_stage" "$from_version" "$to_version" "$target_services"

        if [ ! -s "$PLAN_FILE" ]; then
            log_warning "No services to promote from $from_stage to $to_stage"
        else
            # Initialize report file
            > "$REPORT_FILE"
            echo "Promotion Report - $(date)" >> "$REPORT_FILE"
            echo "-------------------------------------------" >> "$REPORT_FILE"

            local service_count=0
            while IFS='|' read -r service status action build_at img_src img_dest; do
                log_info "Processing $service..."

                # Add small delay between services to avoid rate limits (after first service)
                if [ $service_count -gt 0 ]; then
                    local auth_status
                    auth_status=$(check_docker_auth)
                    if [ "$auth_status" = "unauthenticated" ]; then
                        sleep 3
                    else
                        sleep 1
                    fi
                fi
                service_count=$((service_count + 1))

                # Promote versioned image
                local result
                if create_remote_alias "$img_src" "$img_dest"; then
                    echo "[SUCCESS] $service: $img_src -> $img_dest" >> "$REPORT_FILE"
                    log_success "$service promoted successfully (versioned)"
                    step_success=$((step_success + 1)) || true

                    # Add delay before latest promotion
                    local auth_status
                    auth_status=$(check_docker_auth)
                    if [ "$auth_status" = "unauthenticated" ]; then
                        sleep 2
                    else
                        sleep 1
                    fi

                    # Also promote latest tag
                    local img_src_latest img_dest_latest
                    img_src_latest=$(get_latest_image_name "$img_src")
                    img_dest_latest=$(get_latest_image_name "$img_dest")

                    log_info "Promoting latest tag for $service..."
                    if create_remote_alias "$img_src_latest" "$img_dest_latest"; then
                        echo "[SUCCESS] $service (latest): $img_src_latest -> $img_dest_latest" >> "$REPORT_FILE"
                        log_success "$service latest promoted successfully"
                    else
                        echo "[WARNING] $service (latest): Failed to promote $img_src_latest -> $img_dest_latest" >> "$REPORT_FILE"
                        log_warning "$service latest promotion failed (non-critical)"
                    fi
                else
                    echo "[FAILURE] $service: $img_src -> $img_dest" >> "$REPORT_FILE"
                    log_error "$service promotion failed"
                    step_failure=$((step_failure + 1)) || true
                fi
            done < "$PLAN_FILE"

            echo "-------------------------------------------" >> "$REPORT_FILE"
            cat "$REPORT_FILE"
            rm -f "$PLAN_FILE"

            log_success "Promotion $from_stage -> $to_stage completed"
        fi
    } >&2

    # Return results (stdout only — caller reads this)
    echo "$step_success $step_failure"
}

# Execute full promotion chain
execute_promotion_chain() {
    local from_stage="$1"
    local to_stage="$2"
    local from_version="${3:-${VERSION:-v1.0.0}}"
    local to_version="${4:-${VERSION:-v1.0.0}}"
    local target_services="${5:-}"

    # Build promotion chain
    local stages=()
    while IFS= read -r stage; do
        stages+=("$stage")
    done < <(build_promotion_chain "$from_stage" "$to_stage")

    if [ ${#stages[@]} -eq 0 ]; then
        log_error "Could not build promotion chain from $from_stage to $to_stage"
        exit 1
    fi

    log_header "Chain Promotion"
    log_info "From: $from_stage"
    log_info "To: $to_stage"
    if [ -n "$from_version" ]; then
        log_info "Source version: $from_version"
    fi
    if [ -n "$to_version" ]; then
        log_info "Target version: $to_version"
    fi

    # Create summary report
    local summary_file
    summary_file=$(mktemp)
    local total_promotions=0
    local total_success=0
    local total_failure=0

    # Promote through each stage in the chain
    local i
    for ((i=0; i<${#stages[@]}; i++)); do
        local current_stage="${stages[$i]}"
        local next_stage
        next_stage=$(get_next_stage "$current_stage")

        if [ -z "$next_stage" ]; then
            break
        fi

        # Execute promotion step
        local results
        results=$(execute_promotion_step "$current_stage" "$next_stage" "$from_version" "$to_version" "$target_services")
        read -r step_success step_failure <<< "$results"

        total_promotions=$((total_promotions + step_success + step_failure)) || true
        total_success=$((total_success + step_success)) || true
        total_failure=$((total_failure + step_failure)) || true

        echo "$current_stage -> $next_stage: $step_success SUCCESS, $step_failure FAILURE" >> "$summary_file"

        # Add delay between stage promotions to avoid rate limits (except after last stage)
        if [ $i -lt $((${#stages[@]} - 1)) ]; then
            local auth_status
            auth_status=$(check_docker_auth)
            if [ "$auth_status" = "unauthenticated" ]; then
                log_info "Waiting 30s before next stage (unauthenticated - rate limit protection)..."
                sleep 30
            else
                log_info "Waiting 15s before next stage promotion..."
                sleep 15
            fi
        fi
    done

    # Print summary report
    log_header "Chain Promotion Summary"
    log_info "From: $from_stage"
    log_info "To: $to_stage"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "📈 Statistics:"
    echo "   Total promotions: $total_promotions"
    echo "   ✅ Successes: $total_success"
    echo "   ❌ Failures: $total_failure"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "📋 Step Details:"
    if [ -s "$summary_file" ]; then
        while IFS= read -r line; do
            echo "   $line"
        done < "$summary_file"
    fi
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    log_success "Chain promotion completed: $from_stage -> $to_stage"

    rm -f "$summary_file"

    # Return total failures for error handling
    return $total_failure
}

# Execute downgrade between two stages
execute_downgrade() {
    local from_stage="$1"
    local to_stage="$2"
    local from_version="${3:-${VERSION:-v1.0.0}}"
    local to_version="${4:-${VERSION:-v1.0.0}}"

    log_info "Downgrade: $from_stage -> $to_stage"
    [ -n "$from_version" ] && log_info "From version: $from_version"
    [ -n "$to_version" ] && log_info "To version: $to_version"

    # Generate plan first
    generate_plan "$from_stage" "$to_stage" "$from_version" "$to_version"

    if [ ! -s "$PLAN_FILE" ]; then
        log_error "No services to downgrade"
        exit 1
    fi

    # Initialize report file
    > "$REPORT_FILE"
    echo "Downgrade Report - $(date)" >> "$REPORT_FILE"
    echo "-------------------------------------------" >> "$REPORT_FILE"

    while IFS='|' read -r service status action build_at img_src img_dest; do
        log_info "Processing $service..."

        # Check if source image exists remotely
        if ! image_exists_remote "$img_src"; then
            log_error "Source image does not exist remotely: $img_src"
            echo "[FAILURE] $service: Source image not found remotely - $img_src" >> "$REPORT_FILE"
            continue
        fi

        # Create remote alias using docker --config "$(pwd)" buildx imagetools create
        if timeout 60 docker --config "$PROMOTE_DOCKER_CONFIG" buildx imagetools create --tag "$img_dest" "$img_src"; then
            echo "[SUCCESS] $service: $img_src -> $img_dest" >> "$REPORT_FILE"
            log_success "$service downgraded successfully (versioned)"

            # Also downgrade latest tag
            local img_src_latest img_dest_latest
            img_src_latest=$(get_latest_image_name "$img_src")
            img_dest_latest=$(get_latest_image_name "$img_dest")

            log_info "Downgrading latest tag for $service..."
            if timeout 60 docker --config "$PROMOTE_DOCKER_CONFIG" buildx imagetools create --tag "$img_dest_latest" "$img_src_latest"; then
                echo "[SUCCESS] $service (latest): $img_src_latest -> $img_dest_latest" >> "$REPORT_FILE"
                log_success "$service latest downgraded successfully"
            else
                echo "[WARNING] $service (latest): Failed to downgrade $img_src_latest -> $img_dest_latest" >> "$REPORT_FILE"
                log_warning "$service latest downgrade failed (non-critical)"
            fi
        else
            echo "[FAILURE] $service: $img_src -> $img_dest" >> "$REPORT_FILE"
            log_error "$service downgrade failed"
        fi
    done < "$PLAN_FILE"

    echo "-------------------------------------------" >> "$REPORT_FILE"
    cat "$REPORT_FILE"
    rm -f "$PLAN_FILE"
}

# ============================================================================
# BUILD OPERATIONS
# ============================================================================

# Build a single service with retry
build_service_with_retry() {
    local service="$1"
    local max_attempts="${2:-20}"
    local attempt=1

    log_info "Building service: $service"

    while (( attempt <= max_attempts )); do
        log_info "Attempt $attempt of $max_attempts..."

        if DOCKERFILE="${DOCKERFILE:-Dockerfile}" docker --config "$PROMOTE_DOCKER_CONFIG" compose \
            -p "${PROJECT}" \
            --env-file "${USING_ENV}" \
            --profile "${PROFILE}" \
            "${COMPOSE_FILES[@]}" \
            build --build-arg BUILD_VERSION="${VERSION}" "$service"; then

            log_success "Build successful on attempt $attempt"
            return 0
        fi

        ((attempt++))
        log_warning "Build failed on attempt $((attempt - 1)). Retrying in 10 seconds..."

        for i in {10..1}; do
            echo -n "$i... "
            sleep 1
        done
        echo ""
    done

    log_error "Failed after $max_attempts attempts for service '$service'"
    return 1
}

# Build several services with at most <jobs> running at once.
# Each job logs to its own file, replayed in order so output never interleaves.
# usage: build_services_parallel <jobs> <max_attempts> <service...>
build_services_parallel() {
    local jobs="$1" max_attempts="$2"; shift 2
    local services=("$@")
    if (( jobs <= 1 || ${#services[@]} <= 1 )); then
        local s
        for s in "${services[@]}"; do
            build_service_with_retry "$s" "$max_attempts" || return 1
        done
        return 0
    fi

    local logdir; logdir=$(mktemp -d)
    local -A pids=()
    local s failed=0
    log_info "Building ${#services[@]} services with up to $jobs in parallel"
    for s in "${services[@]}"; do
        while (( $(jobs -rp | wc -l) >= jobs )); do wait -n || true; done
        ( build_service_with_retry "$s" "$max_attempts" ) >"$logdir/$s.log" 2>&1 &
        pids[$s]=$!
    done
    for s in "${services[@]}"; do
        wait "${pids[$s]}" || { failed=1; log_error "Build failed: $s"; }
        cat "$logdir/$s.log"
    done
    rm -rf "$logdir"
    return $failed
}

# Prepare build contexts using dockerize
prepare_build_contexts() {
    log_step "Preparation" "Compiling dockerize and detecting build contexts"

    # Compile dockerize
    tsc -p "${DOCKER_CLI_HOME}/dockerize" | log_info "ok"

    log_info "Detecting build directories from docker-compose..."
    log_info "Compose files: ${COMPOSE_FILES[*]}"

    # Extract unique build contexts from docker-compose config
    local compose_config
    compose_config=$(VERSION="${VERSION:-v1.0.0}" docker --config "$PROMOTE_DOCKER_CONFIG" compose \
        -p "${PROJECT}" \
        --env-file "${USING_ENV}" \
        --profile "${PROFILE}" \
        "${COMPOSE_FILES[@]}" \
        config)

    local build_contexts
    build_contexts=$(echo "$compose_config" | grep -E "^\s+context:" | sed 's/.*context: //' | sort -u)

    log_info "Found build contexts: $build_contexts"

    # Fallback if no contexts found
    if [ -z "$build_contexts" ]; then
        log_warning "No build contexts detected in compose, using fallback..."
        if [ -d "${DEPLOY_HOME}/images" ]; then
            build_contexts="./images"
        elif [ -d "${DEPLOY_HOME}/services" ]; then
            build_contexts="./services"
        fi
    fi

    # Execute dockerize for each build context
    for context in $build_contexts; do
        local context_path="${context#./}"
        if [ ! -d "$context_path" ]; then
            context_path="${DEPLOY_HOME}/${context_path}"
        fi

        if [ -d "$context_path" ]; then
            log_info "Preparing images in: $context_path"
            IMAGES="$context_path" node "${DOCKER_CLI_HOME}/dockerize"
        fi
    done
}
