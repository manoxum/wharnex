#!/bin/bash
# promote-auth.sh - Authentication and credentials management

cmd_auth() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_auth_help
        exit 0
    fi

    local subcommand="${1:-}"
    shift || true

    case "$subcommand" in
        create)
            cmd_auth_create "$@"
            ;;
        copy)
            cmd_auth_copy "$@"
            ;;
        setup)
            cmd_auth_setup "$@"
            ;;
        list|ls)
            cmd_auth_list "$@"
            ;;
        *)
            log_error "Unknown auth subcommand: $subcommand"
            log_info "Usage: bin/promote auth <create|copy|setup|list>"
            exit 1
            ;;
    esac
}

# Create Docker authentication for a user
cmd_auth_create() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
Create Docker authentication for a user

Usage: bin/promote auth create <username>

Description:
  Creates a Docker authentication configuration in ~/.promote/<username>
  This allows managing multiple Docker Hub accounts for different projects.

Arguments:
  username           Docker Hub username to authenticate

Examples:
  bin/promote auth create brainsoftstp
  bin/promote auth create mycompany
EOF
        exit 0
    fi

    local username="${1:-}"

    if [ -z "$username" ]; then
        log_error "Username is required"
        log_info "Usage: bin/promote auth create <username>"
        exit 1
    fi

    # Create promote config directory
    local config_dir="$HOME/.promote"
    local user_config="$config_dir/$username"

    mkdir -p "$config_dir"

    if [ -d "$user_config" ]; then
        log_warning "Authentication for '$username' already exists at $user_config"
        log_info "To re-authenticate, remove the directory first: rm -rf $user_config"
        exit 1
    fi

    mkdir -p "$user_config"

    log_info "Creating Docker authentication for '$username'..."
    log_info "Config directory: $user_config"
    log_info "Please enter your Docker Hub password/access token:"

    # Run docker login with custom config
    if docker --config "$user_config" login -u "$username"; then
        log_success "Authentication created successfully for '$username'"
        log_info "Config stored at: $user_config"
        log_info "Use 'bin/promote auth copy $username' to use this authentication in a project"
    else
        log_error "Failed to authenticate '$username'"
        rm -rf "$user_config"
        exit 1
    fi
}

# Copy one stored authentication into its isolated project profile.
# A Docker Hub config has one auth entry per registry, not per username, so
# merging several accounts into one config.json makes the last one win.
ensure_project_promote_ignored() {
    local project_root="${1:-$(pwd)}"
    local ignore_file="$project_root/.gitignore"

    # Keep credentials out of the repository even for projects initialized
    # before promote gained per-account profiles. A repository-local rule is
    # intentional: it protects every clone and does not depend on a developer
    # having a global Git exclude configured.
    mkdir -p "$project_root"
    if [ ! -f "$ignore_file" ]; then
        : > "$ignore_file"
    fi
    if ! grep -Fqx '/.promote/' "$ignore_file" && ! grep -Fqx '.promote/' "$ignore_file"; then
        printf '\n# Docker credentials copied by bin/promote auth copy. Never commit.\n/.promote/\n' >> "$ignore_file"
        log_success "Added /.promote/ to $ignore_file"
    fi
}

copy_auth_to_project_profile() {
    local username="$1"
    local project_root="${2:-$(pwd)}"
    local user_config="$HOME/.promote/$username"
    local profile_dir="$project_root/.promote/$username"

    if [ ! -f "$user_config/config.json" ]; then
        log_warning "No stored config.json found for '$username'"
        return 1
    fi

    ensure_project_promote_ignored "$project_root"
    mkdir -p "$profile_dir"
    cp "$user_config/config.json" "$profile_dir/config.json"
    log_success "Copied authentication for '$username' to $profile_dir"
}

# Copy authentication from users to local project
cmd_auth_copy() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
Copy Docker authentication from users to local project

Usage: bin/promote auth copy <username> [username...]

Description:
  Copies Docker authentication from ~/.promote/<username> to the local project.
  This allows using pre-configured Docker Hub accounts in the current project.

Arguments:
  username           One or more usernames to copy authentication from

Examples:
  bin/promote auth copy brainsoftstp
  bin/promote auth copy user1 user2 user3
EOF
        exit 0
    fi

    if [ $# -eq 0 ]; then
        log_error "At least one username is required"
        log_info "Usage: bin/promote auth copy <username> [username...]"
        exit 1
    fi

    local local_config="$(pwd)"
    local copied_any=false

    for username in "$@"; do
        log_info "Copying authentication from '$username' to local project..."
        if copy_auth_to_project_profile "$username" "$local_config"; then
            copied_any=true
        else
            log_info "Create it first with: bin/promote auth create $username"
        fi
    done

    if [ "$copied_any" = true ]; then
        log_success "Authentication setup complete"
        log_info "Local profiles: $local_config/.promote/<username>/config.json"
    else
        log_error "No authentication was copied"
        exit 1
    fi
}

# List available authentications
cmd_auth_list() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
List available Docker authentications

Usage: bin/promote auth list

Description:
  Lists all Docker Hub authentications stored in ~/.promote/

Examples:
  bin/promote auth list
EOF
        exit 0
    fi

    local config_dir="$HOME/.promote"

    if [ ! -d "$config_dir" ]; then
        log_info "No authentications found"
        log_info "Create one with: bin/promote auth create <username>"
        exit 0
    fi

    log_header "Available Docker Authentications"
    echo ""

    local found=false
    for user_dir in "$config_dir"/*/; do
        if [ -d "$user_dir" ]; then
            local username=$(basename "$user_dir")
            if [ -f "$user_dir/config.json" ]; then
                echo "  📦 $username"
                echo "     Path: $user_dir"
                found=true
            fi
        fi
    done

    if [ "$found" = false ]; then
        log_info "No authentications found"
        log_info "Create one with: bin/promote auth create <username>"
    fi
}

# Setup authentication for all Docker users found in images with build
cmd_auth_setup() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
Setup authentication for all Docker users in images with build

Usage: bin/promote auth setup [--force]

Description:
  Analyzes all Docker images with build configuration and extracts
  the Docker Hub usernames from the image names. For each unique user:

  1. Checks if authentication exists locally (./config.json)
  2. If not, tries to copy from ~/.promote/<username>
  3. If not in ~/.promote, prompts to create authentication
  4. Copies the authentication to the local project

  This ensures all required Docker Hub accounts are authenticated
  before publishing images.

Options:
  --force    Re-authenticate even if local config exists

Examples:
  bin/promote auth setup           # Setup auth for all users
  bin/promote auth setup --force   # Force re-authentication
EOF
        exit 0
    fi

    local force=false
    if [[ "$1" == "--force" ]]; then
        force=true
        shift
    fi

    log_header "Setting up Docker authentication for all users"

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

    # Extract unique Docker Hub usernames from image names
    local docker_users=()
    for service in $services; do
        local img
        img=$(get_service_image "$compose_json" "$service")

        if [ "$img" = "null" ] || [ -z "$img" ]; then
            continue
        fi

        # Extract username from image name (format: username/imagename:tag)
        local username
        username=$(echo "$img" | sed 's|/.*||' | sed 's|.*\.io/||')

        if [ -n "$username" ] && [ "$username" != "null" ]; then
            # Check if already in array
            local already_added=false
            for existing_user in "${docker_users[@]}"; do
                if [ "$existing_user" = "$username" ]; then
                    already_added=true
                    break
                fi
            done

            if [ "$already_added" = false ]; then
                docker_users+=("$username")
                log_info "Found Docker user: $username (from service: $service)"
            fi
        fi
    done

    if [ ${#docker_users[@]} -eq 0 ]; then
        log_warning "No Docker Hub usernames found in image names"
        log_info "Images should follow pattern: username/imagename:tag"
        exit 0
    fi

    log_info "Found ${#docker_users[@]} unique Docker Hub user(s)"

    # Process each user
    local config_dir="$HOME/.promote"
    local local_config="$(pwd)"
    local all_setup=true

    for username in "${docker_users[@]}"; do
        echo ""
        log_step "Processing" "Docker user: $username"

        # Check if an isolated profile already exists locally.
        if [ -f "$local_config/.promote/$username/config.json" ] && [ "$force" = false ]; then
            log_success "Authentication for '$username' already exists locally"
            continue
        fi

        local user_config="$config_dir/$username"

        # Check if auth exists in ~/.promote
        if [ -d "$user_config" ] && [ -f "$user_config/config.json" ]; then
            log_info "Found stored authentication for '$username' in ~/.promote"
            copy_auth_to_project_profile "$username" "$local_config" || all_setup=false
        else
            # Need to create authentication
            log_warning "No stored authentication found for '$username'"
            log_info "Creating new authentication for '$username'..."

            mkdir -p "$config_dir"
            mkdir -p "$user_config"

            log_info "Please enter Docker Hub password/access token for '$username':"

            if docker --config "$user_config" login -u "$username"; then
                log_success "Authentication created for '$username'"

                copy_auth_to_project_profile "$username" "$local_config" || all_setup=false
            else
                log_error "Failed to authenticate '$username'"
                all_setup=false
                rm -rf "$user_config"
            fi
        fi
    done

    echo ""
    if [ "$all_setup" = true ]; then
        log_success "All Docker authentications setup complete"
        log_info "Local profiles: $local_config/.promote/<username>/config.json"
    else
        log_warning "Some authentications failed. Please check the errors above."
        exit 1
    fi
}

# ============================================================================
# DOCKERFILE GENERATION
# ============================================================================
