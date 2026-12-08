#!/bin/bash
# promote-core.sh - Core functions for stage and version management

# ============================================================================
# STAGE MANAGEMENT FUNCTIONS
# ============================================================================

# Get all stages in order
get_stages() {
    ensure_stages_file
    grep -E '^\s+-' "$STAGES_FILE" | sed 's/^\s*-\s*//'
}

# Get stage index in hierarchy (0-based)
get_stage_index() {
    local stage="$1"
    local i=0

    while IFS= read -r s; do
        if [ "$s" = "$stage" ]; then
            echo $i
            return 0
        fi
        ((i++))
    done < <(get_stages)
    echo -1
}

# Get previous stage in hierarchy
get_previous_stage() {
    local stage="$1"
    local index

    index=$(get_stage_index "$stage")

    if [ "$index" -le 0 ]; then
        echo ""
        return
    fi

    get_stages | sed -n "${index}p"
}

# Get next stage in hierarchy
get_next_stage() {
    local stage="$1"
    local index
    local total

    index=$(get_stage_index "$stage")
    total=$(get_stages | wc -l)

    if [ "$index" -ge $((total - 1)) ]; then
        echo ""
        return
    fi

    get_stages | sed -n "$((index + 2))p"
}

# Validate stage exists
validate_stage() {
    local stage="$1"

    if ! get_stages | grep -q "^${stage}$"; then
        log_error "Stage '$stage' not found in hierarchy"
        log_info "Use 'bin/promote stages list' to see available stages"
        exit 1
    fi
}

# Find the last stage with published images
find_last_published_stage() {
    local target_stage="$1"
    local stages=()

    while IFS= read -r stage; do
        [ -z "$stage" ] && continue
        stages+=("$stage")
    done < <(get_stages)

    # Iterate from target stage backwards to find last published
    local target_index=-1
    local i=0
    for stage in "${stages[@]}"; do
        if [ "$stage" = "$target_stage" ]; then
            target_index=$i
            break
        fi
        i=$((i + 1))
    done

    if [ $target_index -eq -1 ]; then
        echo ""
        return
    fi

    # Check from target backwards
    for ((i=target_index; i>=0; i--)); do
        local stage="${stages[$i]}"
        local compose_json

        compose_json=$(get_compose_json "${VERSION:-v1.0.0}" "$stage")

        if [ -z "$compose_json" ]; then
            continue
        fi

        local services
        services=$(get_build_services "$compose_json")

        if [ -z "$services" ]; then
            continue
        fi

        local all_published=true
        for service in $services; do
            local img
            img=$(get_service_image "$compose_json" "$service")

            if [ "$img" != "null" ] && [ -n "$img" ]; then
                if ! image_exists_remote "$img"; then
                    all_published=false
                    break
                fi
            fi
        done

        if [ "$all_published" = true ]; then
            echo "$stage"
            return
        fi
    done

    # No stage found with all images published
    echo ""
}

# Build promotion chain between two stages
build_promotion_chain() {
    local from_stage="$1"
    local to_stage="$2"
    local stages=()
    local chain=()

    while IFS= read -r stage; do
        [ -z "$stage" ] && continue
        stages+=("$stage")
    done < <(get_stages)

    # Find indices
    local start_index=-1
    local end_index=-1
    local i=0

    for stage in "${stages[@]}"; do
        if [ "$stage" = "$from_stage" ]; then
            start_index=$i
        fi
        if [ "$stage" = "$to_stage" ]; then
            end_index=$i
        fi
        i=$((i + 1))
    done

    if [ $start_index -eq -1 ] || [ $end_index -eq -1 ]; then
        log_error "Invalid stage in promotion chain"
        exit 1
    fi

    if [ $start_index -ge $end_index ]; then
        log_error "Cannot promote: $from_stage is after or equal to $to_stage in hierarchy"
        exit 1
    fi

    # Build chain
    for ((i=start_index; i<end_index; i++)); do
        chain+=("${stages[$i]}")
    done

    printf '%s\n' "${chain[@]}"
}

# ============================================================================
# VERSION MANAGEMENT FUNCTIONS
# ============================================================================

# Read current version from VERSION file
get_current_version() {
    if [ -f "VERSION" ]; then
        cat VERSION
    else
        echo "v1.0.0"
    fi
}

# Write version to VERSION file
set_version() {
    local version="$1"
    echo "$version" > VERSION
}

# Increment version with major/minor/patch flags
increment_version() {
    local current_version="$1"
    local inc_major="$2"
    local inc_minor="$3"
    local inc_patch="$4"

    # Remove 'v' prefix if present
    local version="${current_version#v}"

    # Split version into parts
    local major minor patch
    major=$(echo "$version" | cut -d. -f1)
    minor=$(echo "$version" | cut -d. -f2)
    patch=$(echo "$version" | cut -d. -f3)

    # Apply increment rules
    if [ "$inc_major" = "true" ]; then
        major=$((major + 1))
        minor=0
        patch=0
    fi

    if [ "$inc_minor" = "true" ]; then
        minor=$((minor + 1))
        if [ "$inc_major" != "true" ]; then
            patch=0
        fi
    fi

    if [ "$inc_patch" = "true" ]; then
        patch=$((patch + 1))
    fi

    # Reconstruct version
    echo "v${major}.${minor}.${patch}"
}

# Parse version flags from arguments
parse_version_flags() {
    local inc_major="false"
    local inc_minor="false"
    local inc_patch="false"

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
            *)
                shift
                ;;
        esac
    done

    echo "$inc_major $inc_minor $inc_patch"
}

# Resolve version flags according to the new rules
# Usage: resolve_version_flags <from_version> <to_version> <version>
# Outputs: from_version to_version
resolve_version_flags() {
    local from_version="$1"
    local to_version="$2"
    local version="$3"
    local default_version

    default_version=$(get_current_version)

    # Rule 2.3: If --version is specified, use it for both from and to
    if [ -n "$version" ]; then
        echo "$version $version"
        return
    fi

    # Rule 2.2: If neither --from-version nor --to-version is specified, use project VERSION
    if [ -z "$from_version" ] && [ -z "$to_version" ]; then
        echo "$default_version $default_version"
        return
    fi

    # Rule 2.1: If only one is specified, the other must be defined
    if [ -z "$from_version" ] && [ -n "$to_version" ]; then
        log_error "--to-version specified but --from-version is missing"
        log_info "When specifying one version flag, both --from-version and --to-version must be provided"
        exit 1
    fi

    if [ -n "$from_version" ] && [ -z "$to_version" ]; then
        log_error "--from-version specified but --to-version is missing"
        log_info "When specifying one version flag, both --from-version and --to-version must be provided"
        exit 1
    fi

    echo "$from_version $to_version"
}

# Check if a version has been published to a stage
# Usage: version_published <version> <stage>
version_published() {
    local version="$1"
    local stage="$2"
    local compose_json
    local services

    compose_json=$(get_compose_json "$version" "$stage")

    if [ -z "$compose_json" ]; then
        return 1
    fi

    services=$(get_build_services "$compose_json")

    if [ -z "$services" ]; then
        return 1
    fi

    # Check if all services for this version/stage are published
    for service in $services; do
        local img
        img=$(get_service_image "$compose_json" "$service")

        if [ "$img" != "null" ] && [ -n "$img" ]; then
            if ! image_exists_remote "$img"; then
                return 1
            fi
        fi
    done

    return 0
}

# ============================================================================
# STAGE CRUD OPERATIONS
# ============================================================================

# List all stages
cmd_stages_list() {
    ensure_stages_file
    log_header "Stage Hierarchy"
    local i=0
    while IFS= read -r stage; do
        local marker=""
        if [ "$stage" = "${STAGE:-}" ]; then
            marker=" ← current"
        fi
        echo "  [$i] $stage$marker"
        i=$((i + 1))
    done < <(get_stages)
}

# Create a new stage
cmd_stages_create() {
    local name="$1"
    local before=""
    local after=""

    shift
    while [[ $# -gt 0 ]]; do
        case $1 in
            --before)
                before="$2"
                shift 2
                ;;
            --after)
                after="$2"
                shift 2
                ;;
            *)
                log_error "Unknown option: $1"
                exit 1
                ;;
        esac
    done

    if [ -z "$name" ]; then
        log_error "Stage name is required"
        exit 1
    fi

    ensure_stages_file

    # Check if stage already exists
    if get_stages | grep -q "^${name}$"; then
        log_error "Stage '$name' already exists"
        exit 1
    fi

    # Cannot create main
    if [ "$name" = "main" ]; then
        log_error "Cannot create stage named 'main' (it's the default entry stage)"
        exit 1
    fi

    local temp_file
    temp_file=$(mktemp)

    # Write YAML header
    echo "stages:" > "$temp_file"

    if [ -n "$before" ]; then
        validate_stage "$before"
        # Insert before specified stage
        while IFS= read -r stage; do
            if [ "$stage" = "$before" ]; then
                echo "  - $name" >> "$temp_file"
            fi
            echo "  - $stage" >> "$temp_file"
        done < <(get_stages)
        log_success "Stage '$name' created before '$before'"
    elif [ -n "$after" ]; then
        validate_stage "$after"
        # Insert after specified stage
        while IFS= read -r stage; do
            echo "  - $stage" >> "$temp_file"
            if [ "$stage" = "$after" ]; then
                echo "  - $name" >> "$temp_file"
            fi
        done < <(get_stages)
        log_success "Stage '$name' created after '$after'"
    else
        # Append to end
        while IFS= read -r stage; do
            echo "  - $stage" >> "$temp_file"
        done < <(get_stages)
        echo "  - $name" >> "$temp_file"
        log_success "Stage '$name' created at end of hierarchy"
    fi

    mv "$temp_file" "$STAGES_FILE"
}

# Remove a stage
cmd_stages_remove() {
    local name="$1"

    if [ -z "$name" ]; then
        log_error "Stage name is required"
        exit 1
    fi

    ensure_stages_file
    validate_stage "$name"

    # Cannot remove main
    if [ "$name" = "main" ]; then
        log_error "Cannot remove 'main' stage (it's the default entry stage)"
        exit 1
    fi

    local temp_file
    temp_file=$(mktemp)

    # Write YAML header
    echo "stages:" > "$temp_file"

    # Filter out the stage to remove
    while IFS= read -r stage; do
        if [ "$stage" != "$name" ]; then
            echo "  - $stage" >> "$temp_file"
        fi
    done < <(get_stages)

    mv "$temp_file" "$STAGES_FILE"

    log_success "Stage '$name' removed"
}
