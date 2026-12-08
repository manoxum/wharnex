#!/bin/bash
# promote-normalize.sh - Image naming normalization logic

# ============================================================================
# IMAGE NAMING STANDARD
# Pattern: $DOCKERHUB/private:$projectName-${ServiceName}-${STAGE}-${VERSION}
# Example: brainsoftstp/private:flowcore-be-main-v1.0.6
# ============================================================================

# Get normalized image name for a service
# Arguments: $1=project_name, $2=service_name, $3=stage, $4=version
get_normalized_image_name() {
    local project_name="$1"
    local service_name="$2"
    local stage="${3:-main}"
    local version="${4:-${VERSION:-v1.0.0}}"

    # Get Docker Hub namespace from environment or project config
    local docker_user="${DOCKERHUB:-}"

    if [ -z "$docker_user" ] && [ -f "DOCKERHUB" ]; then
        docker_user=$(cat DOCKERHUB)
    fi

    # Try to extract from existing image or config
    if [ -z "$docker_user" ]; then
        # Try to get from compose config
        local compose_json
        compose_json=$(get_compose_json "$version" "$stage" 2>/dev/null)
        if [ -n "$compose_json" ]; then
            local existing_image
            existing_image=$(get_service_image "$compose_json" "$service_name")
            if [ "$existing_image" != "null" ] && [ -n "$existing_image" ]; then
                # Extract registry user from existing image
                docker_user=$(echo "$existing_image" | cut -d'/' -f1 | cut -d'.' -f1)
                # If it's just the image name without registry, use default
                if [ "$docker_user" = "$existing_image" ]; then
                    docker_user=""
                fi
            fi
        fi
    fi

    # Fallback to default
    if [ -z "$docker_user" ]; then
        docker_user="brainsoftstp"
        log_warning "DOCKERHUB not configured, using default: $docker_user" || true
        log_info "Set DOCKERHUB or create the DOCKERHUB file to override" || true
    fi

    # Normalize version (ensure 'v' prefix)
    if [[ ! "$version" =~ ^v ]]; then
        version="v${version}"
    fi

    # Build normalized name
    echo "${docker_user}/private:${project_name}-${service_name}-${stage}-${version}"
}

# Parse image name and extract components
# Returns: project_name|service_name|stage|version
parse_image_name() {
    local image="$1"

    # Remove registry prefix if present
    local image_part
    image_part=$(echo "$image" | sed 's|^[^/]*/||')

    # Extract tag part (after :)
    local tag
    tag=$(echo "$image_part" | cut -d':' -f2)

    if [ -z "$tag" ] || [ "$tag" = "$image_part" ]; then
        echo "|||"
        return
    fi

    # Parse tag components: projectName-ServiceName-STAGE-VERSION
    # Expected format: flowcore-be-backend-main-v1.0.6
    local project_name service_name stage version

    # Extract version (last part after last -v or -V)
    if [[ "$tag" =~ -[vV][0-9] ]]; then
        version=$(echo "$tag" | grep -oE '[vV][0-9]+\.[0-9]+\.[0-9]+$' || echo "")
        if [ -n "$version" ]; then
            # Remove version from tag to get the rest
            local rest
            rest=$(echo "$tag" | sed "s/-${version}$//")
            # Now parse: projectName-ServiceName-STAGE
            # Stage is typically: main, dev, test, prod, staging
            if [[ "$rest" =~ -(main|dev|test|prod|staging)$ ]]; then
                stage="${BASH_REMATCH[1]}"
                rest=$(echo "$rest" | sed "s/-${stage}$//")
                # Now we have projectName-ServiceName
                # Service name is typically the last part
                service_name=$(echo "$rest" | grep -oE '[^-]+$' || echo "")
                project_name=$(echo "$rest" | sed "s/-${service_name}$//")
            fi
        fi
    fi

    echo "${project_name}|${service_name}|${stage}|${version}"
}

# Check if image name follows the standard
# Returns: 0 if compliant, 1 if not
is_image_compliant() {
    local image="$1"
    local project_name="$2"

    # Must contain /private: in the registry part
    if [[ ! "$image" =~ /private: ]]; then
        return 1
    fi

    # Parse and check components
    local parsed
    parsed=$(parse_image_name "$image")

    local img_project img_service img_stage img_version
    img_project=$(echo "$parsed" | cut -d'|' -f1)
    img_service=$(echo "$parsed" | cut -d'|' -f2)
    img_stage=$(echo "$parsed" | cut -d'|' -f3)
    img_version=$(echo "$parsed" | cut -d'|' -f4)

    # Check if project matches
    if [ -n "$project_name" ] && [ "$img_project" != "$project_name" ]; then
        return 1
    fi

    # Check if all components are present
    if [ -z "$img_project" ] || [ -z "$img_service" ] || [ -z "$img_stage" ] || [ -z "$img_version" ]; then
        return 1
    fi

    return 0
}

# Analyze all images in compose configuration
analyze_image_names() {
    local project_name="$1"
    local target_stage="${2:-}"
    local check_all_stages="${3:-false}"

    log_step "Analysis" "Checking image naming compliance for project: $project_name"

    local stages_to_check=()

    if [ -n "$target_stage" ]; then
        validate_stage "$target_stage"
        stages_to_check=("$target_stage")
    elif [ "$check_all_stages" = "true" ]; then
        while IFS= read -r stage; do
            [ -z "$stage" ] && continue
            stages_to_check+=("$stage")
        done < <(get_stages)
    else
        # Default to current stage or main
        stages_to_check=("${STAGE:-main}")
    fi

    local total_images=0
    local compliant_images=0
    local non_compliant_images=0
    local -a issues=()

    for stage in "${stages_to_check[@]}"; do
        log_info "Analyzing stage: $stage"

        local compose_json
        compose_json=$(get_compose_json "${VERSION:-v1.0.0}" "$stage" 2>/dev/null)

        if [ -z "$compose_json" ]; then
            log_warning "Could not get compose config for stage: $stage"
            continue
        fi

        local services
        services=$(get_build_services "$compose_json")

        if [ -z "$services" ]; then
            log_warning "No services with build configuration found for stage: $stage"
            continue
        fi

        for service in $services; do
            local current_image
            current_image=$(get_service_image "$compose_json" "$service")

            if [ "$current_image" = "null" ] || [ -z "$current_image" ]; then
                log_warning "Service $service has no image defined"
                issues+=("$stage|$service|NO_IMAGE|No image defined")
                ((non_compliant_images++)) || true
                ((total_images++)) || true
                continue
            fi

            local expected_image
            expected_image=$(get_normalized_image_name "$project_name" "$service" "$stage" "${VERSION:-v1.0.0}")

            ((total_images++)) || true

            if is_image_compliant "$current_image" "$project_name"; then
                log_success "$service: ✓ Compliant"
                log_info "  Current: $current_image"
                if [ "$current_image" = "$expected_image" ]; then
                    ((compliant_images++)) || true
                else
                    log_warning "  Expected: $expected_image"
                    issues+=("$stage|$service|MISMATCH|$current_image|$expected_image")
                    ((non_compliant_images++)) || true
                fi
            else
                log_error "$service: ✗ Non-compliant"
                log_info "  Current:  $current_image"
                log_info "  Expected: $expected_image"
                issues+=("$stage|$service|NON_COMPLIANT|$current_image|$expected_image")
                ((non_compliant_images++)) || true
            fi
        done
    done

    # Summary
    echo ""
    log_header "Analysis Summary"
    echo "📊 Total images analyzed: $total_images"
    echo "✅ Compliant: $compliant_images"
    echo "❌ Non-compliant: $non_compliant_images"

    if [ ${#issues[@]} -gt 0 ]; then
        echo ""
        log_header "Issues Found"
        for issue in "${issues[@]}"; do
            echo "  $issue"
        done
        return 1
    fi

    log_success "All images follow the naming standard!"
    return 0
}

# Normalize image names in docker-compose files
normalize_image_names() {
    local project_name="$1"
    local target_stage="${2:-}"
    local dry_run="${3:-false}"

    log_step "Normalization" "Applying naming standard for project: $project_name"
    [ "$dry_run" = "true" ] && log_warning "DRY RUN MODE - No changes will be made"

    local stages_to_check=()

    if [ -n "$target_stage" ]; then
        validate_stage "$target_stage"
        stages_to_check=("$target_stage")
    else
        # Default to current stage or main
        stages_to_check=("${STAGE:-main}")
    fi

    local normalized_count=0
    local skipped_count=0
    local error_count=0

    for stage in "${stages_to_check[@]}"; do
        log_info "Processing stage: $stage"

        local compose_json
        compose_json=$(get_compose_json "${VERSION:-v1.0.0}" "$stage" 2>/dev/null)

        if [ -z "$compose_json" ]; then
            log_warning "Could not get compose config for stage: $stage"
            continue
        fi

        local services
        services=$(get_build_services "$compose_json")

        for service in $services; do
            local current_image
            current_image=$(get_service_image "$compose_json" "$service")

            if [ "$current_image" = "null" ] || [ -z "$current_image" ]; then
                log_warning "$service: No image defined, skipping"
                ((skipped_count++))
                continue
            fi

            local expected_image
            expected_image=$(get_normalized_image_name "$project_name" "$service" "$stage" "${VERSION:-v1.0.0}")

            if [ "$current_image" = "$expected_image" ]; then
                log_success "$service: Already normalized"
                ((skipped_count++))
                continue
            fi

            if [ "$dry_run" = "true" ]; then
                log_info "$service: Would normalize"
                log_info "  From: $current_image"
                log_info "  To:   $expected_image"
                ((normalized_count++))
                continue
            fi

            # Perform normalization
            log_info "$service: Normalizing..."
            log_info "  From: $current_image"
            log_info "  To:   $expected_image"

            # Check if source image exists
            local source_exists=false
            if docker image inspect "$current_image" &>/dev/null; then
                source_exists=true
            elif image_exists_remote "$current_image"; then
                source_exists=true
            fi

            if [ "$source_exists" = "false" ]; then
                log_warning "$service: Source image not found, skipping"
                ((skipped_count++))
                continue
            fi

            # Tag the image with the new name (locally)
            if docker --config "$(pwd)" tag "$current_image" "$expected_image" 2>/dev/null; then
                log_success "$service: Tagged locally"

                # If the normalized image name has different registry, push it
                if [ "$dry_run" = "false" ]; then
                    log_info "$service: Pushing normalized image..."
                    if docker --config "$(pwd)" push "$expected_image" 2>/dev/null; then
                        log_success "$service: Normalized and pushed"
                        ((normalized_count++))
                    else
                        log_error "$service: Failed to push normalized image"
                        ((error_count++))
                    fi
                fi
            else
                log_error "$service: Failed to tag image"
                ((error_count++))
            fi
        done
    done

    # Summary
    echo ""
    log_header "Normalization Summary"
    echo "📊 Normalized: $normalized_count"
    echo "⏭️  Skipped: $skipped_count"
    echo "❌ Errors: $error_count"

    if [ $error_count -gt 0 ]; then
        return 1
    fi

    log_success "Normalization completed!"
    return 0
}
