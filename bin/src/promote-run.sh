#!/bin/bash
# promote-run.sh - Docker compose run command for local development

# ============================================================================
# RUN COMMAND
# ============================================================================

# Get current stage from promote.yml
get_current_stage() {
    if [ -f "promote.yml" ]; then
        grep "^current_stage:" promote.yml 2>/dev/null | cut -d: -f2 | xargs
    fi
}

# Get project name: $PROJECT env var → promote.yml project: → fallback "project"
get_project_name() {
    local yml_project
    yml_project=$(grep "^project:" promote.yml 2>/dev/null | cut -d: -f2 | xargs)
    echo "${PROJECT:-${yml_project:-project}}"
}

# Create temporary compose file without restart directives
# This prevents containers from auto-restarting during local development
create_temp_compose_no_restart() {
    local env_file="$1"
    shift
    local compose_files=("$@")
    local temp_compose="/tmp/docker-compose.run.$$.$RANDOM.yml"

    local compose_cmd=(docker --config "$(pwd)" compose)
    if [ -n "$env_file" ] && [ -f "$env_file" ]; then
        compose_cmd+=(--env-file "$env_file")
    fi

    # Generate merged compose config (redirect logs to stderr)
    local merged_config
    if ! merged_config=$("${compose_cmd[@]}" "${compose_files[@]}" config 2>/dev/null); then
        log_error "Failed to generate merged compose config" >&2
        return 1
    fi

    # Remove restart directives using yq if available, otherwise sed
    local processed_config
    if command -v yq &>/dev/null; then
        # Use yq to properly disable restart policies for all services
        if ! processed_config=$(echo "$merged_config" | yq 'del(.services.*.restart) | (.services[] | select(tag == "!!map") | .restart) = "no"' - 2>/dev/null); then
            log_warning "yq failed while processing compose config, falling back to sed" >&2
            processed_config=$(echo "$merged_config" | sed -E 's/^([[:space:]]*)restart:[[:space:]]*.*/\1restart: "no"/')
        fi
    else
        # Fallback: use sed to disable restart lines (less precise but works)
        processed_config=$(echo "$merged_config" | sed -E 's/^([[:space:]]*)restart:[[:space:]]*.*/\1restart: "no"/')
    fi

    # Write to temp file
    echo "$processed_config" > "$temp_compose"

    # Log to stderr so stdout only contains the temp file path
    log_step "Preparing" "temporary compose file (restart disabled)" >&2
    log_info "Created temporary compose: $temp_compose" >&2
    log_info "Set restart policy to no for all services" >&2

    # Return only the temp file path on stdout
    echo "$temp_compose"
}

# Run docker compose with the appropriate env file and compose files
cmd_run() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
Usage: bin/promote run [deploy|infra|service|*] [+<extra-compose>] [options]

Run docker compose for local development with environment from .env.<current_stage>

Subcommands:
  (none)       Run the main docker-compose.yml
  deploy       Run docker-compose.deploy.yml (includes assets, services, and infra)
  infra        Run docker-compose.infra.yml (postgres, mongo, minio only)
  service      Run docker-compose.services.yml (services with infra dependencies)
  *            Run all compose files together

Extra Compose Files:
  +<name>      Add an extra compose file (e.g., +assets.port adds docker-compose.assets.port.yml)
  Can be used multiple times to add multiple files

Options:
  -d, --detach    Run in detached mode (background) [default: true]
  --no-logs       Don't follow logs after starting
  --build         Build images before starting
  --dev           Run the full stack in dev mode (no restart policy)
  --retry [count] Retry docker compose up on failure (default: 20)
  --force-recreate Force recreate containers
  --no-deps       Don't start linked services
  --rm            Remove containers when stopped
  -v, --volume    Remove named volumes when stopping
  Any other docker compose up options are passed through

Description:
  Starts docker compose using the .env.<current_stage> file defined in promote.yml.
  The current_stage is read from promote.yml (default: main).

  The command automatically detects and uses the correct .env file based on the
  current_stage configuration in promote.yml.

Examples:
  bin/promote run                         # Run main docker-compose.yml
  bin/promote run deploy                  # Run deploy configuration
  bin/promote run infra                   # Run infrastructure only (postgres, mongo, minio)
  bin/promote run service                 # Run application services with infra
  bin/promote run *                       # Run all compose files
  bin/promote run -d                      # Run detached
  bin/promote run infra -d                # Run infrastructure in background
  bin/promote run deploy --build          # Build before starting
  bin/promote run --dev                   # Run full stack in dev mode (no restart policy)
  bin/promote run service --dev --retry   # Run services in dev mode and retry on failure
  bin/promote run service --force-recreate # Force recreate containers
  bin/promote run +assets.port            # Run main + assets.port compose
  bin/promote run infra +assets.net       # Run infra + assets.net compose
  bin/promote run deploy +assets.port +assets.net -d  # Run deploy with extra files
EOF
        exit 0
    fi

    local compose_type="main"
    local detach="--detach"
    local follow_logs=true
    local build=""
    local dockerfile=""
    local dev_mode=false
    local compose_type_explicit=false
    local max_attempts="1"
    local force_recreate=""
    local no_deps=""
    local rm_containers=""
    local remove_volumes=""
    local extra_args=()
    local extra_compose_files=()

    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case "$1" in
            # Extra compose files with + prefix
            +*)
                local extra_file="${1#+}"  # Remove the + prefix
                # Convert shorthand to full filename (e.g., assets.port -> docker-compose.assets.port.yml)
                if [[ "$extra_file" == *.* ]] || [[ "$extra_file" == *-* ]]; then
                    extra_compose_files+=("docker-compose.${extra_file}.yml")
                else
                    extra_compose_files+=("docker-compose.${extra_file}.yml")
                fi
                shift
                ;;
            # Known compose types
            deploy|infra|service|main|"*"|all)
                compose_type="$1"
                compose_type_explicit=true
                shift
                ;;
            # Options
            -d|--detach)
                detach="--detach"
                shift
                ;;
            --no-logs)
                follow_logs=false
                shift
                ;;
            --build)
                build="--build"
                shift
                ;;
            --dev)
                dev_mode=true
                dockerfile="dev.dockerfile"
                build="--build"
                shift
                ;;
            --retry)
                max_attempts="20"
                if [[ -n "${2:-}" && "$2" =~ ^[0-9]+$ ]]; then
                    max_attempts="$2"
                    shift 2
                else
                    shift
                fi
                ;;
            --retry=*)
                max_attempts="${1#--retry=}"
                shift
                ;;
            --force-recreate)
                force_recreate="--force-recreate"
                shift
                ;;
            --no-deps)
                no_deps="--no-deps"
                shift
                ;;
            --rm)
                # This is for 'run' command, but for 'up' we don't use --rm directly
                shift
                ;;
            -v|--volume)
                remove_volumes="--volumes"
                shift
                ;;
            # Help option
            -h|--help)
                # Handled at the start of function
                shift
                ;;
            # Anything else goes to extra_args for docker compose
            *)
                extra_args+=("$1")
                shift
                ;;
        esac
    done

    if [ "$dev_mode" = true ] && [ "$compose_type_explicit" = false ]; then
        compose_type="all"
    fi

    # Ensure Docker context exists
    ensure_docker_context

    # Get current stage from promote.yml
    local current_stage
    current_stage=$(get_current_stage)
    current_stage="${current_stage:-main}"

    # Determine env file
    local env_file=".env.${current_stage}"
    if [ ! -f "$env_file" ]; then
        log_warning "Environment file not found: $env_file"
        # Fallback to common env files
        for fallback in ".env.local" ".env" "stack.env" ".env.example"; do
            if [ -f "$fallback" ]; then
                env_file="$fallback"
                log_info "Using fallback env file: $env_file"
                break
            fi
        done
    fi

    log_header "Running Docker Compose"
    log_info "Stage: $current_stage"
    if [ -n "$env_file" ] && [ -f "$env_file" ]; then
        log_info "Env file: $env_file"
    else
        log_info "Env file: none"
    fi
    log_info "Compose type: $compose_type"
    [ "$dev_mode" = true ] && log_info "Dev mode: enabled"

    if ! [[ "$max_attempts" =~ ^[0-9]+$ ]] || [ "$max_attempts" -lt 1 ]; then
        log_error "--retry must be a positive integer"
        exit 1
    fi

    if [ -n "$dockerfile" ]; then
        export DOCKERFILE="$dockerfile"
        log_info "Using DOCKERFILE: $DOCKERFILE"
    fi

    if [ "$max_attempts" -gt 1 ]; then
        log_info "Retry attempts: $max_attempts"
    fi

    # Build compose command based on type
    local compose_files=()
    local project_name; project_name=$(get_project_name)

    case "$compose_type" in
        main)
            compose_files+=("-f" "docker-compose.yml")
            log_step "Starting" "main compose configuration"
            ;;
        deploy)
            if [ -f "docker-compose.deploy.yml" ]; then
                compose_files+=("-f" "docker-compose.deploy.yml")
                log_step "Starting" "deploy configuration (assets + services + infra)"
            else
                log_error "docker-compose.deploy.yml not found"
                exit 1
            fi
            ;;
        infra)
            if [ -f "docker-compose.infra.yml" ]; then
                compose_files+=("-f" "docker-compose.infra.yml")
                log_step "Starting" "infrastructure only (postgres, mongo, minio)"
            else
                log_error "docker-compose.infra.yml not found"
                exit 1
            fi
            ;;
        service)
            if [ -f "docker-compose.services.yml" ]; then
                compose_files+=("-f" "docker-compose.services.yml")
                log_step "Starting" "services with infrastructure dependencies"
            else
                log_error "docker-compose.services.yml not found"
                exit 1
            fi
            ;;
        *|all)
            # Run the full compose stack. Prefer docker-compose.yml because it is
            # the aggregator that can include build, services, and infra files.
            if [ -f "docker-compose.yml" ]; then
                compose_files+=("-f" "docker-compose.yml")
                log_step "Starting" "all configurations via main compose"
            elif [ -f "docker-compose.deploy.yml" ]; then
                compose_files+=("-f" "docker-compose.deploy.yml")
                log_step "Starting" "all configurations via deploy"
            else
                # Stack multiple compose files
                [ -f "docker-compose.yml" ] && compose_files+=("-f" "docker-compose.yml")
                [ -f "docker-compose.infra.yml" ] && compose_files+=("-f" "docker-compose.infra.yml")
                [ -f "docker-compose.services.yml" ] && compose_files+=("-f" "docker-compose.services.yml")
                log_step "Starting" "all available compose files"
            fi
            ;;
        *)
            log_error "Unknown compose type: $compose_type"
            log_info "Valid types: main, deploy, infra, service, *"
            exit 1
            ;;
    esac


    # Add extra compose files specified with + prefix
    if [ ${#extra_compose_files[@]} -gt 0 ]; then
        log_info "Extra compose files:"
        for extra_file in "${extra_compose_files[@]}"; do
            if [ -f "$extra_file" ]; then
                compose_files+=("-f" "$extra_file")
                log_info "  + $extra_file"
            else
                log_warning "  + $extra_file (not found, skipping)"
            fi
        done
    fi

    # Create temporary compose file without restart directives
    local temp_compose
    temp_compose=$(create_temp_compose_no_restart "$env_file" "${compose_files[@]}")
    if [ $? -ne 0 ] || [ -z "$temp_compose" ]; then
        log_error "Failed to create temporary compose file"
        exit 1
    fi

    # Cleanup temp file on exit
    trap "rm -f '$temp_compose'" EXIT

    # Build the docker compose command using only the temp file
    local cmd_args=(
        "-f" "$temp_compose"
        "up"
    )

    # Add optional flags
    [ -n "$detach" ] && cmd_args+=("--detach")
    [ -n "$build" ] && cmd_args+=("--build")
    [ -n "$force_recreate" ] && cmd_args+=("--force-recreate")
    [ -n "$no_deps" ] && cmd_args+=("--no-deps")
    [ -n "$remove_volumes" ] && cmd_args+=("--volumes")

    # Add any extra args
    if [ ${#extra_args[@]} -gt 0 ]; then
        cmd_args+=("${extra_args[@]}")
    fi

    # Show the command
    log_info "Executing: docker compose ${cmd_args[*]}"
    log_info "Note: Using temporary compose file with restart policy disabled"
    echo ""

    # Execute docker compose
    local attempt=1
    while (( attempt <= max_attempts )); do
        if [ "$max_attempts" -gt 1 ]; then
            log_info "Attempt $attempt of $max_attempts..."
        fi

        if docker --config "$(pwd)" compose "${cmd_args[@]}"; then
            break
        fi

        if (( attempt >= max_attempts )); then
            log_error "Failed to start docker compose after $max_attempts attempt(s)"
            exit 1
        fi

        log_warning "Docker compose failed on attempt $attempt. Retrying in 10 seconds..."
        for i in {10..1}; do
            echo -n "$i... "
            sleep 1
        done
        echo ""
        ((attempt++))
    done

    log_success "Docker compose started successfully"

    # Follow logs if in detached mode and --no-logs not specified
    if [ "$follow_logs" = true ] && [ -n "$detach" ]; then
        log_info "Following logs (Ctrl+C to stop)..."
        echo ""
        # Use the same compose files for logs
        docker --config "$(pwd)" compose -f "$temp_compose" logs -f
    fi
}

# ============================================================================
# STOP COMMAND (complement to run)
# ============================================================================

cmd_stop() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
Usage: bin/promote stop [deploy|infra|service|*] [options]

Stop docker compose services

Subcommands:
  (none)       Stop the main docker-compose.yml
  deploy       Stop docker-compose.deploy.yml
  infra        Stop docker-compose.infra.yml
  service      Stop docker-compose.services.yml
  *            Stop all compose files

Options:
  -v, --volumes   Remove named volumes
  -t, --timeout   Specify a shutdown timeout (default: 10s)
  Any other docker compose down options are passed through

Examples:
  bin/promote stop                        # Stop main compose
  bin/promote stop deploy                 # Stop deploy configuration
  bin/promote stop infra -v             # Stop infrastructure and remove volumes
EOF
        exit 0
    fi

    local compose_type="main"
    local remove_volumes=""
    local timeout=""
    local extra_args=()

    # If first arg is provided and is not an option, use it as compose type
    if [[ -n "${1:-}" ]] && [[ "$1" != -* ]]; then
        compose_type="$1"
        shift  # Remove compose_type from args
    elif [[ -n "${1:-}" ]] && [[ "$1" == -* ]]; then
        # First arg is an option, keep default "main" and add to extra_args
        extra_args+=("$1")
        shift
    fi

    # Parse remaining options
    while [[ $# -gt 0 ]]; do
        case "$1" in
            -v|--volumes)
                remove_volumes="--volumes"
                shift
                ;;
            -t|--timeout)
                timeout="$2"
                shift 2
                ;;
            *)
                extra_args+=("$1")
                shift
                ;;
        esac
    done

    # Ensure Docker context exists
    ensure_docker_context

    # Get current stage from promote.yml
    local current_stage
    current_stage=$(get_current_stage)
    current_stage="${current_stage:-main}"

    # Determine env file
    local env_file=".env.${current_stage}"
    if [ ! -f "$env_file" ]; then
        for fallback in ".env.local" ".env" "stack.env" ".env.example"; do
            if [ -f "$fallback" ]; then
                env_file="$fallback"
                break
            fi
        done
    fi

    log_header "Stopping Docker Compose"
    log_info "Stage: $current_stage"
    if [ -n "$env_file" ] && [ -f "$env_file" ]; then
        log_info "Env file: $env_file"
    else
        log_info "Env file: none"
    fi
    log_info "Compose type: $compose_type"

    # Build compose command based on type
    local compose_files=()

    case "$compose_type" in
        main)
            compose_files+=("-f" "docker-compose.yml")
            ;;
        deploy)
            compose_files+=("-f" "docker-compose.deploy.yml")
            ;;
        infra)
            compose_files+=("-f" "docker-compose.infra.yml")
            ;;
        service)
            compose_files+=("-f" "docker-compose.services.yml")
            ;;
        *|all)
            if [ -f "docker-compose.deploy.yml" ]; then
                compose_files+=("-f" "docker-compose.deploy.yml")
            else
                [ -f "docker-compose.yml" ] && compose_files+=("-f" "docker-compose.yml")
                [ -f "docker-compose.infra.yml" ] && compose_files+=("-f" "docker-compose.infra.yml")
                [ -f "docker-compose.services.yml" ] && compose_files+=("-f" "docker-compose.services.yml")
            fi
            ;;
    esac

    # Build the docker compose command
    local cmd_args=()
    if [ -n "$env_file" ] && [ -f "$env_file" ]; then
        cmd_args+=("--env-file" "$env_file")
    fi
    cmd_args+=(
        "${compose_files[@]}"
        "down"
    )

    [ -n "$remove_volumes" ] && cmd_args+=("--volumes")
    [ -n "$timeout" ] && cmd_args+=("--timeout" "$timeout")

    # Add any extra args
    if [ ${#extra_args[@]} -gt 0 ]; then
        cmd_args+=("${extra_args[@]}")
    fi

    log_info "Executing: docker compose ${cmd_args[*]}"
    echo ""

    if ! docker --config "$(pwd)" compose "${cmd_args[@]}"; then
        log_error "Failed to stop docker compose"
        exit 1
    fi

    log_success "Docker compose stopped successfully"
}

# ============================================================================
# DEV COMMAND
# ============================================================================

# Read a scalar value from promote.yml using a dot-notation key.
# Usage: _promote_yml_scalar <key> <default>
# Example: _promote_yml_scalar "dev.dockerfile" "dev.dockerfile"
_promote_yml_scalar() {
    local key="$1"
    local default="$2"
    local section="${key%%.*}"
    local field="${key#*.}"

    if [ ! -f "promote.yml" ]; then
        echo "$default"
        return
    fi

    local in_section=false
    local value=""
    while IFS= read -r line; do
        if [[ "$line" =~ ^${section}: ]]; then
            in_section=true
            continue
        fi
        # Exit section on next top-level key
        if [ "$in_section" = true ] && [[ "$line" =~ ^[a-zA-Z] ]]; then
            break
        fi
        if [ "$in_section" = true ] && [[ "$line" =~ ^[[:space:]]+${field}:[[:space:]]*(.+)$ ]]; then
            value="${BASH_REMATCH[1]}"
            value=$(echo "$value" | xargs)
            break
        fi
    done < "promote.yml"

    echo "${value:-$default}"
}

# Read a YAML list from promote.yml under a dot-notation key.
# Prints each list item on its own line. Falls back to space-separated default.
# Usage: _promote_yml_list <key> <default-space-separated>
_promote_yml_list() {
    local key="$1"
    local default="$2"
    local section="${key%%.*}"
    local field="${key#*.}"

    if [ ! -f "promote.yml" ]; then
        echo "$default" | tr ' ' '\n'
        return
    fi

    local in_section=false
    local in_list=false
    local items=()

    while IFS= read -r line; do
        if [[ "$line" =~ ^${section}: ]]; then
            in_section=true
            continue
        fi
        if [ "$in_section" = true ] && [[ "$line" =~ ^[a-zA-Z] ]]; then
            break
        fi
        if [ "$in_section" = true ] && [[ "$line" =~ ^[[:space:]]+${field}: ]]; then
            in_list=true
            continue
        fi
        if [ "$in_list" = true ] && [[ "$line" =~ ^[[:space:]]+-[[:space:]]+(.+)$ ]]; then
            items+=("${BASH_REMATCH[1]}")
            continue
        fi
        # Exit list on a new key inside the same section
        if [ "$in_list" = true ] && [[ "$line" =~ ^[[:space:]]+[a-zA-Z] ]] && [[ ! "$line" =~ ^[[:space:]]+-[[:space:]] ]]; then
            break
        fi
    done < "promote.yml"

    if [ ${#items[@]} -gt 0 ]; then
        printf '%s\n' "${items[@]}"
    else
        echo "$default" | tr ' ' '\n'
    fi
}

# ============================================================================
# DEV OVERLAY GENERATOR
# Reads dev.services and dev.volumes from promote.yml and writes a Docker
# Compose overlay file — replaces docker-compose.assets.dev.yml.
# Returns 0 if content was found, 1 if the sections are empty.
# ============================================================================
_generate_dev_overlay_compose() {
    local output_file="$1"
    local promote_file="${2:-promote.yml}"

    [ ! -f "$promote_file" ] && return 1

    local in_dev=false
    local current_section=""   # "services" | "volumes" | ""
    local -a services_lines=()
    local -a volumes_lines=()

    while IFS= read -r line; do
        # Strip comment-only lines (the overlay is a temp file, comments not needed)
        [[ "$line" =~ ^[[:space:]]*"#" ]] && continue

        # Enter dev: top-level block
        if [[ "$line" =~ ^dev:[[:space:]]*$ ]]; then
            in_dev=true; current_section=""; continue
        fi
        # Exit dev: on any other top-level key (no leading spaces)
        if $in_dev && [[ "$line" =~ ^[a-zA-Z_] ]]; then
            break
        fi
        $in_dev || continue

        # Detect dev sub-keys: exactly 2-space indent then a letter/underscore.
        # Deeper lines (4+ spaces) have a space at position 2, so they don't match.
        if [[ "${line:0:2}" == "  " && "${line:2:1}" =~ [a-zA-Z_] ]]; then
            case "${line%%:*}" in
                "  services") current_section="services" ;;
                "  volumes")  current_section="volumes"  ;;
                *)            current_section=""          ;;
            esac
            continue
        fi

        [ -z "$current_section" ] && continue

        # Collect content, dedented by 2 (removes the dev: indentation level)
        if [ "$current_section" = "services" ]; then
            services_lines+=("${line:2}")
        else
            volumes_lines+=("${line:2}")
        fi
    done < "$promote_file"

    [ ${#services_lines[@]} -eq 0 ] && [ ${#volumes_lines[@]} -eq 0 ] && return 1

    {
        if [ ${#services_lines[@]} -gt 0 ]; then
            echo "services:"
            printf '%s\n' "${services_lines[@]}"
        fi
        if [ ${#volumes_lines[@]} -gt 0 ]; then
            [ ${#services_lines[@]} -gt 0 ] && echo ""
            echo "volumes:"
            printf '%s\n' "${volumes_lines[@]}"
        fi
    } > "$output_file"

    return 0
}

cmd_dev() {
    if [[ "${1:-}" == "--help" ]] || [[ "${1:-}" == "-h" ]]; then
        cat << 'EOF'
Usage: bin/promote dev [options]

Start the project in development mode.

Default behaviour (no flags):
  Starts all services detached with `docker compose up -d --build`.
  The dev image is ultra-light (only Node + corepack + entrypoint).
  On first start the entrypoint runs `pnpm install` inside the container
  and stores a hash in the node_modules volume; subsequent starts skip
  the install and are near-instant.
  Source code is available immediately via bind mounts — NestJS and Vite
  pick up changes through inotify without any extra process.

  To react to lockfile changes without stopping containers use:
    bin/promote watch --service <svc> --path <lockfile>:-:exec \
        --exec "pnpm install --frozen-lockfile"

Configuration (promote.yml):
  dev.dockerfile      Dockerfile for dev builds (default: dev.dockerfile)
  dev.services        Service overrides (volumes, env, healthcheck) — generates
                      a temp overlay; replaces docker-compose.assets.dev.yml
  dev.volumes         Named volume declarations for dev
  dev.compose_files   Additional overlays appended after the generated dev overlay
                      (default: none)

Options:
  --watch       Enter Docker Compose Watch mode (monitors dev.dockerfile /
                dev-entrypoint.sh for rebuilds). Runs in the foreground.
  -h, --help    Show this help

Examples:
  bin/promote dev           # Start dev stack detached (fast, default)
  bin/promote dev --watch   # Start and enter watch mode (foreground)
EOF
        exit 0
    fi

    while [[ $# -gt 0 ]]; do
        case "$1" in
            *) shift ;;
        esac
    done

    ensure_docker_context

    local dev_dockerfile current_stage env_file
    dev_dockerfile=$(_promote_yml_scalar "dev.dockerfile" "dev.dockerfile")
    current_stage=$(get_current_stage)
    current_stage="${current_stage:-main}"

    env_file=".env.${current_stage}"
    if [ ! -f "$env_file" ]; then
        for fallback in ".env.local" ".env" "stack.env"; do
            if [ -f "$fallback" ]; then env_file="$fallback"; break; fi
        done
    fi

    export DOCKERFILE="$dev_dockerfile"

    log_header "Dev Mode"
    log_info "Dockerfile : $DOCKERFILE"
    log_info "Stage      : $current_stage"
    log_info "Env file   : $env_file"

    # ── Build compose file list ──────────────────────────────────────────────
    local compose_args=("${COMPOSE_FILES[@]}")

    # 1. Generate dev overlay from promote.yml dev.services / dev.volumes
    local _dev_overlay="/tmp/promote-dev-overlay.$$.yml"
    if _generate_dev_overlay_compose "$_dev_overlay"; then
        compose_args+=("-f" "$_dev_overlay")
        log_info "Dev overlay : generated from promote.yml dev.services"
        # shellcheck disable=SC2064
        trap "rm -f '$_dev_overlay'" EXIT
    else
        log_warning "No dev.services/volumes in promote.yml — overlay skipped"
    fi

    # 2. Append extra overlays listed in dev.compose_files (e.g. ports)
    while IFS= read -r extra_file; do
        extra_file=$(echo "$extra_file" | xargs)
        [ -z "$extra_file" ] && continue
        if [ -f "$extra_file" ]; then
            compose_args+=("-f" "$extra_file")
            log_info "Extra file : $extra_file"
        else
            log_warning "Dev compose file not found, skipping: $extra_file"
        fi
    done < <(_promote_yml_list "dev.compose_files")

    local project_name; project_name=$(get_project_name)

    log_step "Starting" "dev stack (detached)"
    echo ""
    docker --config "$(pwd)" compose \
        -p "$project_name" \
        --env-file "$env_file" \
        "${compose_args[@]}" \
        up --detach --build
    log_success "Dev stack started."
    log_info "  Logs  : docker compose logs -f"
    log_info "  Watch : bin/promote watch   (file watcher — no docker watch dependency)"
}
