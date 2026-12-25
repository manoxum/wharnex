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
  Creates a Docker authentication configuration in ~/.kaxf/<username>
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
    local config_dir="$HOME/.kaxf"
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

# Seconds since the epoch when the credentials of a profile were written (0: none).
_profile_time() {
    local time
    time=$(stat -c %Y "$1/config.json" 2>/dev/null || stat -f %m "$1/config.json" 2>/dev/null) || time=0
    printf '%s' "${time:-0}"
}

# Move .promote (the old name) to .kaxf inside $1. When both exist they are merged: of a profile in both, the most
# recent stays and the other is kept in .kaxf/.old. Same rules as kxf (cli/internal/promote/credentials.go).
_move_credentials() {
    local from="$1/.promote" to="$1/.kaxf" src name loser kept n
    if [ ! -e "$to" ]; then
        mv "$from" "$to" || return 1
    else
        for src in "$from"/* "$from"/.[!.]*; do
            [ -e "$src" ] || continue
            name=$(basename -- "$src")
            if [ -e "$to/$name" ]; then
                loser="$src"
                [ "$(_profile_time "$src")" -gt "$(_profile_time "$to/$name")" ] && loser="$to/$name"
                mkdir -p "$to/.old" || return 1
                kept="$to/.old/$name"
                n=1
                while [ -e "$kept" ]; do kept="$to/.old/$name-$n"; n=$((n + 1)); done
                mv -- "$loser" "$kept" || return 1
                [ "$loser" = "$src" ] && continue
            fi
            mv -- "$src" "$to/$name" || return 1
        done
        rmdir "$from" || return 1
    fi
    chmod 700 "$to"
    log_success "Moved Docker credentials from $from to $to"
}

# Runs before every command. A failure never stops it: the profiles stay in .promote.
migrate_credentials() {
    local project_root="${1:-$(pwd)}" tracked=""
    if [ -d "$HOME/.promote" ]; then
        _move_credentials "$HOME" || log_warning "Could not move all of $HOME/.promote to $HOME/.kaxf"
    fi
    if [ -d "$project_root/.promote" ] && [ "$project_root" != "$HOME" ]; then
        tracked=$(git -C "$project_root" ls-files -- .promote 2>/dev/null) || tracked=""
        # The new folder must be ignored before any credential is in it.
        if ! ensure_project_credentials_ignored "$project_root"; then
            log_warning "Credentials kept in $project_root/.promote"
        elif ! _move_credentials "$project_root"; then
            log_warning "Could not move all of $project_root/.promote to $project_root/.kaxf"
        elif [ -n "$tracked" ]; then
            log_warning ".promote was tracked by git: commit its removal and change those passwords or tokens, they stay in the git history"
        fi
    fi
    return 0
}

# Copy one stored authentication into its isolated project profile.
# A Docker Hub config has one auth entry per registry, not per username, so
# merging several accounts into one config.json makes the last one win.
# Returns 1, and the credentials must not be written, when git would not ignore them.
ensure_project_credentials_ignored() {
    local project_root="${1:-$(pwd)}"
    local ignore_file="$project_root/.gitignore"
    local rule='\n# Docker credentials of kxf (kaxf). Never commit.\n/.kaxf/\n'
    local probe='.kaxf/account/config.json'

    # Keep credentials out of the repository even for projects initialized
    # before promote gained per-account profiles. A repository-local rule is
    # intentional: it protects every clone and does not depend on a developer
    # having a global Git exclude configured.
    mkdir -p "$project_root"
    if ! grep -Eqx '/?\.kaxf/[[:space:]]*' "$ignore_file" 2>/dev/null; then
        if ! printf "$rule" >> "$ignore_file"; then
            log_error "Could not protect the credentials in $ignore_file"
            return 1
        fi
        log_success "Added /.kaxf/ to $ignore_file"
    fi
    git -C "$project_root" rev-parse --is-inside-work-tree >/dev/null 2>&1 || return 0
    if [ -n "$(git -C "$project_root" ls-files -- .kaxf)" ]; then
        log_error "Credentials in $project_root/.kaxf are already tracked by git; .gitignore does not protect them"
        log_info "Stop tracking them with: git rm -r --cached .kaxf"
        log_info "If they were ever committed, change the password or token: it stays in the git history"
        return 1
    fi
    if ! git -C "$project_root" check-ignore -q --no-index -- "$probe"; then
        # A later exception such as !/.kaxf/ cancels the rule: the last match wins.
        printf "$rule" >> "$ignore_file" || return 1
        if ! git -C "$project_root" check-ignore -q --no-index -- "$probe"; then
            log_error "git still does not ignore $project_root/.kaxf; check the project's .gitignore"
            return 1
        fi
    fi
}

copy_auth_to_project_profile() {
    local username="$1"
    local project_root="${2:-$(pwd)}"
    local user_config="$HOME/.kaxf/$username"
    local profile_dir="$project_root/.kaxf/$username"

    if [ ! -f "$user_config/config.json" ]; then
        log_warning "No stored config.json found for '$username'"
        log_info "Create it first with: bin/promote auth create $username"
        return 1
    fi

    ensure_project_credentials_ignored "$project_root" || return 1
    mkdir -p "$profile_dir"
    cp "$user_config/config.json" "$profile_dir/config.json" || return 1
    chmod 600 "$profile_dir/config.json"
    log_success "Copied authentication for '$username' to $profile_dir"
}

# Copy authentication from users to local project
cmd_auth_copy() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
Copy Docker authentication from users to local project

Usage: bin/promote auth copy <username> [username...]

Description:
  Copies Docker authentication from ~/.kaxf/<username> to the local project.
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
        fi
    done

    if [ "$copied_any" = true ]; then
        log_success "Authentication setup complete"
        log_info "Local profiles: $local_config/.kaxf/<username>/config.json"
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
  Lists all Docker Hub authentications stored in ~/.kaxf/

Examples:
  bin/promote auth list
EOF
        exit 0
    fi

    local config_dir="$HOME/.kaxf"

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
  2. If not, tries to copy from ~/.kaxf/<username>
  3. If not in ~/.kaxf, prompts to create authentication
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
    local config_dir="$HOME/.kaxf"
    local local_config="$(pwd)"
    local all_setup=true

    for username in "${docker_users[@]}"; do
        echo ""
        log_step "Processing" "Docker user: $username"

        # Check if an isolated profile already exists locally.
        if [ -f "$local_config/.kaxf/$username/config.json" ] && [ "$force" = false ]; then
            log_success "Authentication for '$username' already exists locally"
            continue
        fi

        local user_config="$config_dir/$username"

        # Check if auth exists in ~/.kaxf
        if [ -d "$user_config" ] && [ -f "$user_config/config.json" ]; then
            log_info "Found stored authentication for '$username' in ~/.kaxf"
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
        log_info "Local profiles: $local_config/.kaxf/<username>/config.json"
    else
        log_warning "Some authentications failed. Please check the errors above."
        exit 1
    fi
}

# ============================================================================
# DOCKERFILE GENERATION
# ============================================================================
