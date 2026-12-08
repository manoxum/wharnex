#!/bin/bash
# promote-plan.sh - Plan generation logic for promotion

# ============================================================================
# PLAN GENERATION
# ============================================================================

# Generate promotion plan between two stages
generate_plan() {
    local from_stage="$1"
    local to_stage="$2"
    local from_version="${3:-${VERSION:-v1.0.0}}"
    local to_version="${4:-${VERSION:-v1.0.0}}"
    local target_services="${5:-}"

    validate_stage "$from_stage"
    validate_stage "$to_stage"

    # Clear plan file
    > "$PLAN_FILE"

    log_info "Analyzing promotion: $from_stage -> $to_stage"
    log_info "From version: $from_version, To version: $to_version"

    if [ -n "$target_services" ]; then
        log_info "Target services: $target_services"
    fi

    # Get compose JSON for source stage
    local compose_json
    compose_json=$(get_compose_json "$from_version" "$from_stage")

    if [ -z "$compose_json" ]; then
        log_error "Could not get compose config for source stage: $from_stage"
        exit 1
    fi

    # Get services with build
    local services
    services=$(get_build_services "$compose_json")

    # Filter services if target_services is specified
    if [ -n "$target_services" ]; then
        local filtered_services=""
        for target_service in $target_services; do
            if echo "$services" | grep -q "^${target_service}$"; then
                filtered_services="$filtered_services $target_service"
            else
                log_warning "Service '$target_service' not found or has no build configuration"
            fi
        done
        services="${filtered_services# }"
    fi

    # Get target compose JSON once (not in loop)
    local target_json
    target_json=$(get_compose_json "$to_version" "$to_stage")

    if [ -z "$target_json" ]; then
        log_error "Could not get compose config for target stage: $to_stage"
        exit 1
    fi

    # Generate plan entries
    for service in $services; do
        local img_src img_dest build_at status action

        # Get source image
        img_src=$(get_service_image "$compose_json" "$service")

        # Get target image from pre-fetched JSON
        img_dest=$(get_service_image "$target_json" "$service")

        # Check if source image exists remotely
        build_at="N/A"
        if [ "$img_src" != "null" ] && [ -n "$img_src" ]; then
            if image_exists_remote "$img_src"; then
                build_at="REMOTE"
            fi
        fi

        # Determine status and action
        if [ "$build_at" != "N/A" ] && [ -n "$build_at" ]; then
            status="READY"
            action="PROMOTE"
        else
            status="MISSING"
            action="BUILD_REQ"
        fi

        # Write to plan file: SERVICE|STATUS|ACTION|BUILD_AT|IMG_SRC|IMG_DEST
        echo "${service}|${status}|${action}|${build_at}|${img_src}|${img_dest}" >> "$PLAN_FILE"
    done

    log_success "Analysis complete. Plan saved to $PLAN_FILE"
    echo ""
    display_plan
}

# Display the current plan
display_plan() {
    if [ ! -s "$PLAN_FILE" ]; then
        log_warning "No services found for promotion"
        return
    fi

    log_header "Promotion Plan"

    while IFS='|' read -r service status action build_at origin target; do
        echo "📦 Service: $service"
        echo "   Status: $status"
        echo "   Action: $action"
        echo "   Build At: $build_at"
        echo "   Origin: $origin"
        echo "   Target: $target"
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    done < "$PLAN_FILE"
}

# Check if plan is ready for execution
is_plan_ready() {
    if [ ! -f "$PLAN_FILE" ] || [ ! -s "$PLAN_FILE" ]; then
        return 1
    fi

    # Check if any service has BUILD_REQ status
    while IFS='|' read -r service status action build_at origin target; do
        if [ "$action" = "BUILD_REQ" ]; then
            return 1
        fi
    done < "$PLAN_FILE"

    return 0
}

# Count services in plan
count_plan_services() {
    if [ ! -f "$PLAN_FILE" ]; then
        echo 0
        return
    fi
    wc -l < "$PLAN_FILE" | tr -d ' '
}

# Get plan summary
get_plan_summary() {
    local total=0
    local ready=0
    local missing=0

    if [ ! -f "$PLAN_FILE" ]; then
        echo "0 0 0"
        return
    fi

    while IFS='|' read -r service status action build_at origin target; do
        total=$((total + 1))
        if [ "$status" = "READY" ]; then
            ready=$((ready + 1))
        else
            missing=$((missing + 1))
        fi
    done < "$PLAN_FILE"

    echo "$total $ready $missing"
}
