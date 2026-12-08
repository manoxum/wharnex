#!/bin/bash
# promote-utils.sh - Utility functions and logging for promote

# Configuration files
STAGES_FILE="promote.yml"
PLAN_FILE="/tmp/docker_promote_plan.txt"
REPORT_FILE="./promotion_report.log"

# Global throttling state (requests per minute tracking)
DOCKER_API_LAST_CALL_FILE="/tmp/docker_api_last_call"
DOCKER_API_MIN_INTERVAL=2  # Minimum seconds between API calls to avoid abuse limit

# Default stages hierarchy
DEFAULT_STAGES="main
dev
test
prod"

# Docker defaults to the project config for backwards compatibility. Commands
# using --dockerhub can switch this to an account-specific config directory.
export PROMOTE_DOCKER_CONFIG="${PROMOTE_DOCKER_CONFIG:-$(pwd)}"

# Apply a per-command Docker Hub namespace override. This takes precedence over
# values loaded from the environment or the DOCKERHUB file.
is_valid_dockerhub_account() {
    [[ "$1" =~ ^[A-Za-z0-9][A-Za-z0-9_-]*$ ]]
}

set_dockerhub_override() {
    local dockerhub="${1:-}"
    local project_auth_config="$(pwd)/.promote/${dockerhub}/config.json"
    local stored_auth_config="${HOME}/.promote/${dockerhub}/config.json"
    if [ -z "$dockerhub" ] || [[ "$dockerhub" == --* ]]; then
        log_error "--dockerhub requires a Docker Hub account/namespace"
        return 1
    fi
    if ! is_valid_dockerhub_account "$dockerhub"; then
        log_error "Conta Docker Hub inválida: '$dockerhub'"
        log_info "Para usar todos os perfis locais, passe: --dockerhub '*'"
        log_info "As aspas impedem o shell de expandir * em nomes de ficheiros."
        return 1
    fi
    if [ -f "$project_auth_config" ]; then
        export PROMOTE_DOCKER_CONFIG="${project_auth_config%/config.json}"
    elif [ -f "$stored_auth_config" ]; then
        # Supports existing accounts created with `promote auth create` while
        # projects are migrated to local account profiles.
        export PROMOTE_DOCKER_CONFIG="${stored_auth_config%/config.json}"
    else
        log_error "No authentication profile found for '$dockerhub'"
        log_info "Run: bin/promote auth copy $dockerhub"
        return 1
    fi

    export DOCKERHUB="$dockerhub"
    log_info "Using Docker Hub account: $DOCKERHUB"
}

# Return the Docker Hub profiles copied into this repository. Credentials are
# deliberately never discovered from ~/.promote here: `--dockerhub '*'` is a
# project-scoped operation and must only use profiles the user explicitly
# copied into .promote/.
get_project_dockerhub_profiles() {
    local project_root="${1:-$(pwd)}"
    local profile_dir profile

    [ -d "$project_root/.promote" ] || return 0

    for profile_dir in "$project_root"/.promote/*; do
        [ -d "$profile_dir" ] || continue
        [ -f "$profile_dir/config.json" ] || continue
        profile=$(basename "$profile_dir")
        [ -n "$profile" ] && printf '%s\n' "$profile"
    done | LC_ALL=C sort
}

# ============================================================================
# DOCKER CONTEXT MANAGEMENT
# ============================================================================

# Ensure Docker context exists in project directory
ensure_docker_context() {
    local context_dir="$(pwd)/contexts/meta"
    local user_contexts="${HOME}/.docker/contexts/meta"

    # Only copy contexts if project explicitly has a contexts directory
    # Otherwise, rely on globally active Docker context
    if [ -d "$context_dir" ] && [ -n "$(ls -A "$context_dir" 2>/dev/null)" ]; then
        log_info "Using project-specific Docker contexts from: $context_dir"
    else
        log_info "No project-specific Docker contexts found, will use globally active context"
    fi

    configure_docker_endpoint || true
}

docker_host_uri_path() {
    local host="$1"
    if [[ "$host" == unix://* ]]; then
        echo "${host#unix://}"
    else
        echo ""
    fi
}

docker_info_ok() {
    docker --config "$PROMOTE_DOCKER_CONFIG" info >/dev/null 2>&1
}

add_docker_host_candidate() {
    local candidate="$1"
    [ -z "$candidate" ] && return 0
    case " ${DOCKER_HOST_CANDIDATES[*]} " in
        *" $candidate "*) return 0 ;;
        *) DOCKER_HOST_CANDIDATES+=("$candidate") ;;
    esac
}

collect_docker_context_candidates() {
    local meta_file host

    if command -v docker >/dev/null 2>&1; then
        host=$(docker context inspect desktop-linux --format '{{.Endpoints.docker.Host}}' 2>/dev/null || true)
        add_docker_host_candidate "$host"

        host=$(docker context inspect default --format '{{.Endpoints.docker.Host}}' 2>/dev/null || true)
        add_docker_host_candidate "$host"
    fi

    for meta_file in "$(pwd)"/contexts/meta/*/meta.json "${HOME}"/.docker/contexts/meta/*/meta.json; do
        [ -f "$meta_file" ] || continue
        host=$(sed -n 's/.*"Host":"\([^"]*\)".*/\1/p' "$meta_file" | head -n 1)
        add_docker_host_candidate "$host"
    done
}

configure_docker_endpoint() {
    [ "${PROMOTE_DOCKER_ENDPOINT_CONFIGURED:-false}" = "true" ] && return 0

    # First, try to use the globally active Docker context
    if command -v docker >/dev/null 2>&1; then
        local active_context
        active_context=$(docker context show 2>/dev/null || true)
        
        if [ -n "$active_context" ] && docker --config "$PROMOTE_DOCKER_CONFIG" --context "$active_context" info >/dev/null 2>&1; then
            export DOCKER_CONTEXT="$active_context"
            unset DOCKER_HOST
            log_success "Using globally active Docker context: ${DOCKER_CONTEXT}"
            export PROMOTE_DOCKER_ENDPOINT_CONFIGURED=true
            return 0
        fi
    fi

    if [ -n "${DOCKER_HOST:-}" ] && docker_info_ok; then
        log_info "Docker endpoint OK via DOCKER_HOST=${DOCKER_HOST}"
        export PROMOTE_DOCKER_ENDPOINT_CONFIGURED=true
        return 0
    fi

    if [ -n "${DOCKER_CONTEXT:-}" ] && docker_info_ok; then
        log_info "Docker endpoint OK via DOCKER_CONTEXT=${DOCKER_CONTEXT}"
        export PROMOTE_DOCKER_ENDPOINT_CONFIGURED=true
        return 0
    fi

    DOCKER_HOST_CANDIDATES=()
    add_docker_host_candidate "unix:///var/run/docker.sock"
    add_docker_host_candidate "unix://${HOME}/.docker/desktop/docker.sock"
    add_docker_host_candidate "unix://${HOME}/.docker/run/docker.sock"
    if [ -n "${XDG_RUNTIME_DIR:-}" ]; then
        add_docker_host_candidate "unix://${XDG_RUNTIME_DIR}/docker.sock"
    fi
    add_docker_host_candidate "unix:///run/user/$(id -u)/docker.sock"
    collect_docker_context_candidates

    local candidate socket_path
    for candidate in "${DOCKER_HOST_CANDIDATES[@]}"; do
        socket_path=$(docker_host_uri_path "$candidate")
        if [ -n "$socket_path" ] && [ ! -S "$socket_path" ]; then
            continue
        fi

        if DOCKER_HOST="$candidate" DOCKER_CONTEXT="" docker --config "$PROMOTE_DOCKER_CONFIG" info >/dev/null 2>&1; then
            export DOCKER_HOST="$candidate"
            unset DOCKER_CONTEXT
            log_success "Docker endpoint detected: ${DOCKER_HOST}"
            export PROMOTE_DOCKER_ENDPOINT_CONFIGURED=true
            return 0
        fi
    done

    log_warning "Docker daemon not reachable yet."
    log_info "Checked Docker Engine, Docker Desktop and rootless Docker sockets."
    log_info "If Docker Desktop is running, expected sockets include:"
    log_info "  ${HOME}/.docker/desktop/docker.sock"
    log_info "  ${HOME}/.docker/run/docker.sock"
    log_info "If Docker Engine is running, expected socket is:"
    log_info "  /var/run/docker.sock"
    export PROMOTE_DOCKER_ENDPOINT_CONFIGURED=false
    return 1
}

require_docker_daemon() {
    if configure_docker_endpoint && docker_info_ok; then
        return 0
    fi

    log_error "Docker is installed but no reachable daemon was found."
    log_info "Start Docker Engine with: sudo systemctl start docker"
    log_info "Or start Docker Desktop and re-run this command."
    return 1
}

# ============================================================================
# DOCKER HUB AUTHENTICATION
# ============================================================================

# Check if authenticated with Docker Hub and return status
check_docker_auth() {
    local auth_status
    auth_status=$(docker --config "$PROMOTE_DOCKER_CONFIG" info 2>&1 | grep -i "username")
    if [ -n "$auth_status" ]; then
        echo "authenticated"
    else
        echo "unauthenticated"
    fi
}

# Warn about rate limits if not authenticated
warn_rate_limits() {
    local auth_status
    auth_status=$(check_docker_auth)

    if [ "$auth_status" = "unauthenticated" ]; then
        log_warning "Not authenticated with Docker Hub - rate limits apply:"
        log_warning "  - Unauthenticated: 100 pulls per 6 hours per IP"
        log_warning "  - Abuse limit: ~1000 requests per minute"
        log_info "Consider authenticating with: docker login"
        log_info "Or upgrade to Docker Hub Pro/Team/Business for unlimited pulls"
        echo ""
    fi
}

# Throttle Docker API calls to avoid abuse rate limit
throttle_docker_api() {
    local min_interval="${1:-$DOCKER_API_MIN_INTERVAL}"

    # Get current time
    local current_time
    current_time=$(date +%s)

    # Check if we have a last call time
    if [ -f "$DOCKER_API_LAST_CALL_FILE" ]; then
        local last_call
        last_call=$(cat "$DOCKER_API_LAST_CALL_FILE")
        local elapsed=$((current_time - last_call))

        # If not enough time has passed, sleep
        if [ $elapsed -lt $min_interval ]; then
            local wait_time=$((min_interval - elapsed))
            sleep $wait_time
        fi
    fi

    # Update last call time
    date +%s > "$DOCKER_API_LAST_CALL_FILE"
}

# ============================================================================
# LOGGING FUNCTIONS
# ============================================================================

log_info() {
    echo "ℹ️  $*"
}

log_success() {
    echo "✅ $*"
}

log_warning() {
    echo "⚠️  $*"
}

log_error() {
    echo "❌ $*"
}

log_step() {
    local step="$1"
    shift
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "📦 $step: $*"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
}

log_header() {
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "📌 $*"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
}

# ============================================================================
# VALIDATION FUNCTIONS
# ============================================================================

# Check if required tools are installed
check_prerequisites() {
    local require_jq="${1:-true}"
    local missing=()

    command -v docker >/dev/null 2>&1 || missing+=("docker")
    if [ "$require_jq" = true ]; then
        command -v jq >/dev/null 2>&1 || missing+=("jq")
    fi
    command -v git >/dev/null 2>&1 || missing+=("git")

    if [ ${#missing[@]} -gt 0 ]; then
        log_error "Missing required tools: ${missing[*]}"
        log_info "Please install the missing tools and try again."
        exit 1
    fi

    # Check if docker daemon is running, try to start if not
    if ! docker info >/dev/null 2>&1; then
        log_warning "Docker daemon is not running, attempting to start..."
        start_docker_daemon
        # Wait a moment for Docker to initialize
        sleep 3
        # Check again
        if ! docker info >/dev/null 2>&1; then
            log_error "Failed to start Docker daemon"
            log_info "Please start Docker manually and try again."
            exit 1
        fi
        log_success "Docker daemon started successfully"
    fi
}

# Start Docker daemon automatically (Engine or Desktop)
start_docker_daemon() {
    local started=false

    # Try Docker Desktop first (common on Linux with Desktop)
    if command -v docker-desktop >/dev/null 2>&1; then
        log_info "Attempting to start Docker Desktop..."
        docker-desktop start >/dev/null 2>&1 && started=true
    fi

    # Try systemctl for Docker Engine
    if [ "$started" = false ] && command -v systemctl >/dev/null 2>&1; then
        log_info "Attempting to start Docker Engine via systemctl..."
        if systemctl start docker 2>/dev/null; then
            started=true
        elif sudo systemctl start docker 2>/dev/null; then
            started=true
        fi
    fi

    # Try service command (older systems)
    if [ "$started" = false ] && command -v service >/dev/null 2>&1; then
        log_info "Attempting to start Docker Engine via service..."
        if sudo service docker start 2>/dev/null; then
            started=true
        fi
    fi

    # Try Docker Desktop via .desktop file (common paths)
    if [ "$started" = false ]; then
        local desktop_paths=(
            "/usr/share/applications/docker-desktop.desktop"
            "/var/lib/snapd/desktop/applications/docker-desktop_docker-desktop.desktop"
            "${HOME}/.local/share/applications/docker-desktop.desktop"
        )
        for desktop_file in "${desktop_paths[@]}"; do
            if [ -f "$desktop_file" ]; then
                log_info "Attempting to start Docker Desktop via desktop file..."
                gtk-launch docker-desktop >/dev/null 2>&1 && started=true
                break
            fi
        done
    fi

    if [ "$started" = false ]; then
        log_error "Could not automatically start Docker"
        log_info "Manual start options:"
        log_info "  - Docker Engine: sudo systemctl start docker"
        log_info "  - Docker Desktop: Start from applications menu or run 'docker-desktop start'"
        return 1
    fi

    # Wait for Docker daemon to be ready
    log_info "Waiting for Docker daemon to be ready..."
    local max_wait=30
    local waited=0
    while [ $waited -lt $max_wait ]; do
        if docker info >/dev/null 2>&1; then
            return 0
        fi
        sleep 1
        waited=$((waited + 1))
    done

    return 1
}

# Ensure stages file exists with default values
ensure_stages_file() {
    if [ ! -f "$STAGES_FILE" ]; then
        cat > "$STAGES_FILE" << 'EOF'
stages:
  - main
  - dev
  - test
  - prod
EOF
        log_success "Created default stages file with: main, dev, test, prod"
    fi
}

# ============================================================================
# DOCKER UTILITY FUNCTIONS
# ============================================================================

# Check if image exists remotely with retry
image_exists_remote() {
    local image="$1"
    local max_attempts=3
    local attempt=0

    # Throttle to avoid abuse rate limit
    throttle_docker_api

    while [ $attempt -lt $max_attempts ]; do
        if docker --config "$PROMOTE_DOCKER_CONFIG" manifest inspect "$image" &>/dev/null; then
            return 0
        fi
        attempt=$((attempt + 1))
        if [ $attempt -lt $max_attempts ]; then
            sleep 2
        fi
    done
    return 1
}

# Get local image digest (sha256)
get_local_image_digest() {
    local image="$1"
    docker image inspect "$image" --format '{{index .RepoDigests 0}}' 2>/dev/null | sed 's/.*@sha256://'
}

# Get remote image digest (sha256)
get_remote_image_digest() {
    local image="$1"

    # Throttle to avoid abuse rate limit
    throttle_docker_api

    # Get manifest digest from remote
    docker --config "$PROMOTE_DOCKER_CONFIG" manifest inspect "$image" 2>/dev/null | jq -r '.config.digest // .manifests[0].digest // empty' | sed 's/sha256://'
}

# Compare local and remote image digests
# Returns: 0 if same, 1 if different, 2 if local not found, 3 if remote not found
compare_image_digests() {
    local image="$1"
    local local_digest remote_digest

    # Check local digest
    local_digest=$(get_local_image_digest "$image")
    if [ -z "$local_digest" ]; then
        return 2
    fi

    # Check remote digest
    remote_digest=$(get_remote_image_digest "$image")
    if [ -z "$remote_digest" ]; then
        return 3
    fi

    # Compare
    if [ "$local_digest" = "$remote_digest" ]; then
        return 0
    else
        return 1
    fi
}

# Get docker --config "$(pwd)" compose JSON configuration
get_compose_json() {
    local version="${1:-${VERSION:-v1.0.0}}"
    local stage="${2:-${STAGE:-main}}"

    VERSION="$version" STAGE="$stage" docker --config "$PROMOTE_DOCKER_CONFIG" compose \
        -p "${PROJECT}" --env-file "${USING_ENV}" --profile "${PROFILE}" \
        "${COMPOSE_FILES[@]}" config --format json 2>/dev/null
}

# Get services with build configuration
get_build_services() {
    local compose_json="$1"
    echo "$compose_json" | jq -r '.services | to_entries | .[] | select(.value.build != null) | .key'
}

# Get image name for a service from compose JSON
get_service_image() {
    local compose_json="$1"
    local service="$2"
    local image

    image=$(echo "$compose_json" | jq -r ".services.\"$service\".image" | tr -d '\n\r')
    echo "${image:-null}"
}

# ============================================================================
# GIT UTILITY FUNCTIONS
# ============================================================================

# Check if directory is in a submodule
is_submodule() {
    local dir="$1"
    local superproject

    superproject=$(cd "$dir" && git rev-parse --show-superproject-working-tree 2>/dev/null)
    [ -n "$superproject" ]
}

# Get superproject root for a directory
get_superproject_root() {
    local dir="$1"
    cd "$dir" && git rev-parse --show-superproject-working-tree 2>/dev/null
}

# Create and push git tag
create_git_tag() {
    local tag_name="$1"
    local build_context="$2"

    if [ -z "$tag_name" ] || [ -z "$build_context" ]; then
        log_warning "Missing tag name or build context, skipping tag creation"
        return 1
    fi

    if [ ! -d "$build_context" ]; then
        log_warning "Build context directory not found: $build_context, skipping tag creation"
        return 1
    fi

    local submodule_root
    submodule_root=$(get_superproject_root "$build_context")

    if [ -n "$submodule_root" ]; then
        log_info "Creating git tag in submodule: $tag_name"
        if (cd "$build_context" && git tag -f "$tag_name"); then
            log_success "Git tag created in submodule: $tag_name"
            if (cd "$build_context" && git push --tags --force); then
                log_success "Git tag pushed to submodule remote"
            else
                log_warning "Failed to push git tag to submodule remote"
            fi
        else
            log_warning "Failed to create git tag in submodule: $tag_name"
        fi
    else
        log_info "Creating git tag: $tag_name"
        if git tag -f "$tag_name"; then
            log_success "Git tag created: $tag_name"
        else
            log_warning "Failed to create git tag: $tag_name"
        fi
    fi
}

# Push all tags to remote
push_git_tags() {
    log_info "Pushing git tags to remote..."
    if git push --tags --force; then
        log_success "Git tags pushed to remote"
    else
        log_warning "Failed to push git tags to remote"
    fi
}

# Generate latest tag name from versioned image
# Converts: brainsoftstp/private:flowcore-be-backend-main-v1.0.6
# To:       brainsoftstp/private:flowcore-be-backend-main-latest
get_latest_image_name() {
    local versioned_image="$1"

    # Remove version suffix (vX.Y.Z or X.Y.Z) and replace with 'latest'
    echo "$versioned_image" | sed -E 's/-v?[0-9]+\.[0-9]+\.[0-9]+$/-latest/'
}

# Generate latest git tag name from versioned tag
# Converts: flowcore-be-backend-main-v1.0.6
# To:       flowcore-be-backend-main-latest
get_latest_git_tag() {
    local versioned_tag="$1"

    # Remove version suffix and replace with 'latest'
    echo "$versioned_tag" | sed -E 's/-v?[0-9]+\.[0-9]+\.[0-9]+$/-latest/'
}

# Create both versioned and latest git tags
create_git_tags_with_latest() {
    local versioned_tag="$1"
    local build_context="$2"

    # Create versioned tag
    create_git_tag "$versioned_tag" "$build_context"

    # Create latest tag
    local latest_tag
    latest_tag=$(get_latest_git_tag "$versioned_tag")
    create_git_tag "$latest_tag" "$build_context"
}

# Tag Docker image with latest and push both
tag_and_push_with_latest() {
    local versioned_image="$1"
    local latest_image
    latest_image=$(get_latest_image_name "$versioned_image")

    # Tag as latest locally
    log_info "Tagging $versioned_image as latest..."
    if docker --config "$PROMOTE_DOCKER_CONFIG" tag "$versioned_image" "$latest_image"; then
        log_success "Tagged as latest: $latest_image"

        # Push versioned image
        log_info "Pushing versioned image: $versioned_image"
        throttle_docker_api
        if docker --config "$PROMOTE_DOCKER_CONFIG" push "$versioned_image"; then
            log_success "Pushed versioned: $versioned_image"
        else
            log_error "Failed to push versioned: $versioned_image"
            return 1
        fi

        # Small delay to avoid rate limits between pushes
        sleep 2

        # Push latest image
        log_info "Pushing latest image: $latest_image"
        throttle_docker_api
        if docker --config "$PROMOTE_DOCKER_CONFIG" push "$latest_image"; then
            log_success "Pushed latest: $latest_image"
        else
            log_error "Failed to push latest: $latest_image"
            return 1
        fi
    else
        log_error "Failed to tag as latest: $versioned_image"
        return 1
    fi

    return 0
}
