#!/bin/bash
# promote-check.sh - Docker and environment validation commands for promote

# ============================================================================
# VERSION CHECKING HELPERS
# ============================================================================

# Compare semantic versions
# Returns: 0 if $1 >= $2, 1 otherwise
_version_gte() {
    local version1="$1"
    local version2="$2"

    # Extract numeric parts for comparison
    local v1=$(echo "$version1" | sed 's/[^0-9.]//g' | cut -d. -f1-3)
    local v2=$(echo "$version2" | sed 's/[^0-9.]//g' | cut -d. -f1-3)

    # Use sort -V for semantic version comparison
    if [ "$(printf '%s\n%s\n' "$v2" "$v1" | sort -V | head -n1)" = "$v2" ]; then
        return 0
    else
        return 1
    fi
}

# Get Docker version
_docker_version() {
    docker --config "$(pwd)" version --format '{{.Client.Version}}' 2>/dev/null || echo "unknown"
}

# Get Docker Compose version
_docker_compose_version() {
    docker --config "$(pwd)" compose version --short 2>/dev/null || docker-compose version --short 2>/dev/null || echo "unknown"
}

# ============================================================================
# DOCKER REQUIREMENTS CHECK
# ============================================================================

# Check all Docker requirements
# Returns: 0 if all checks pass, 1 if any check fails
check_docker_requirements() {
    local failed=0

    # Minimum required versions
    local MIN_DOCKER_VERSION="20.10.0"
    local MIN_COMPOSE_VERSION="2.0.0"

    log_header "Checking Docker Requirements"

    # Check 1: Docker CLI installed
    if ! command -v docker &>/dev/null; then
        log_error "Docker is not installed"
        log_info "Please install Docker: https://docs.docker.com/get-docker/"
        return 1
    fi
    log_success "Docker CLI found"

    # Check 2: Docker daemon running
    if ! docker info &>/dev/null 2>&1; then
        log_error "Docker daemon is not running"
        log_info "Please start Docker Desktop or the Docker service"
        return 1
    fi
    log_success "Docker daemon is running"

    # Check 3: Docker version
    local current_docker_version
    current_docker_version=$(_docker_version)
    if [ "$current_docker_version" = "unknown" ]; then
        log_warning "Could not determine Docker version"
    elif ! _version_gte "$current_docker_version" "$MIN_DOCKER_VERSION"; then
        log_error "Docker version $current_docker_version is too old"
        log_info "Minimum required: $MIN_DOCKER_VERSION"
        log_info "Please upgrade Docker: https://docs.docker.com/engine/install/"
        failed=1
    else
        log_success "Docker version: $current_docker_version"
    fi

    # Check 4: Docker Compose available
    if ! docker --config "$(pwd)" compose version &>/dev/null 2>&1; then
        log_error "Docker Compose is not available"
        log_info "Please install Docker Compose plugin"
        failed=1
    else
        local compose_version
        compose_version=$(_docker_compose_version)
        if [ "$compose_version" != "unknown" ] && ! _version_gte "$compose_version" "$MIN_COMPOSE_VERSION"; then
            log_warning "Docker Compose version $compose_version may be outdated"
            log_info "Minimum recommended: $MIN_COMPOSE_VERSION"
        else
            log_success "Docker Compose: $compose_version"
        fi
    fi

    # Check 5: Ensure Docker context exists
    ensure_docker_context
    if [ ! -d "$(pwd)/contexts/meta" ] || [ -z "$(ls -A "$(pwd)/contexts/meta" 2>/dev/null)" ]; then
        log_error "Could not create Docker context in project"
        log_info "Please ensure ~/.docker/contexts/meta exists and has content"
        failed=1
    fi

    # Check 6: Authentication (warning only, not failure)
    local registry
    registry=$(docker_registry)
    local auth_status
    auth_status=$(check_docker_auth)

    if [ "$auth_status" = "unauthenticated" ]; then
        log_warning "Not authenticated with $registry"
        log_info "Some operations may fail due to rate limits"
        log_info "Run 'bin/promote auth' to authenticate"
    else
        log_success "Authenticated with $registry"
    fi

    # Final result
    if [ $failed -eq 0 ]; then
        log_success "All Docker requirements satisfied"
        return 0
    else
        log_error "Docker requirements check failed"
        return 1
    fi
}

# Get registry from DOCKERHUB file or default
docker_registry() {
    if [ -f "DOCKERHUB" ]; then
        cat DOCKERHUB
    else
        echo "docker.io"
    fi
}

# ============================================================================
# CHECK COMMAND
# ============================================================================

cmd_check() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
Usage: bin/promote check [docker|env|all]

Validate Docker installation, environment setup, and prerequisites.

Subcommands:
  docker (default)  Check Docker installation and configuration
  env               Check environment files and configuration
  all               Run all checks

Description:
  Validates that all prerequisites are in place for using the promote tool.
  Checks include:
    - Docker CLI installed and running
    - Docker version compatibility
    - Docker Compose plugin available
    - Docker context properly configured
    - Docker Hub authentication status
    - Environment files (promote.yml, .env.<stage>)

Examples:
  bin/promote check           # Check Docker installation
  bin/promote check env       # Check environment setup
  bin/promote check all       # Run all checks
EOF
        exit 0
    fi

    local check_type="${1:-docker}"

    case "$check_type" in
        docker)
            check_docker_requirements
            ;;
        env)
            check_environment
            ;;
        all)
            check_docker_requirements && check_environment
            ;;
        *)
            log_error "Unknown check type: $check_type"
            log_info "Valid types: docker, env, all"
            exit 1
            ;;
    esac
}

# ============================================================================
# ENVIRONMENT CHECK
# ============================================================================

check_environment() {
    local failed=0

    log_header "Checking Environment"

    # Check promote.yml exists
    if [ ! -f "promote.yml" ]; then
        log_error "promote.yml not found"
        log_info "Run 'bin/promote init' to create initial configuration"
        failed=1
    else
        log_success "promote.yml found"
    fi

    # Check VERSION file
    if [ ! -f "VERSION" ]; then
        log_warning "VERSION file not found"
        log_info "Run 'bin/promote init' to create version file"
    else
        local version
        version=$(cat VERSION)
        log_success "VERSION file: $version"
    fi

    # Check DOCKERHUB file
    if [ ! -f "DOCKERHUB" ]; then
        log_warning "DOCKERHUB file not found"
        log_info "Run 'bin/promote init' to set Docker Hub user"
    else
        local dockerhub
        dockerhub=$(cat DOCKERHUB)
        log_success "Docker Hub user: $dockerhub"
    fi

    # Check for .env.example
    if [ ! -f ".env.example" ]; then
        log_warning ".env.example not found"
        log_info "Run 'bin/promote init' to create environment template"
    else
        log_success ".env.example found"
    fi

    # Check current stage env file
    local current_stage
    if [ -f "promote.yml" ]; then
        current_stage=$(grep "^current_stage:" promote.yml 2>/dev/null | cut -d: -f2 | xargs)
        current_stage="${current_stage:-main}"

        if [ -f ".env.${current_stage}" ]; then
            log_success "Environment file for stage '$current_stage': .env.${current_stage}"
        else
            log_warning "Environment file for stage '$current_stage' not found: .env.${current_stage}"
            log_info "Run 'bin/promote env generate ${current_stage}' to create it"
        fi
    fi

    # Check docker-compose.yml
    if [ ! -f "docker-compose.yml" ]; then
        log_error "docker-compose.yml not found"
        failed=1
    else
        log_success "docker-compose.yml found"
    fi

    # Final result
    if [ $failed -eq 0 ]; then
        log_success "Environment check completed"
        return 0
    else
        log_error "Environment check failed"
        return 1
    fi
}

# ============================================================================
# VALIDATE COMMAND (used by other commands)
# ============================================================================

# Quick validation that returns immediately on failure
validate_prerequisites() {
    # Check Docker is available
    if ! command -v docker &>/dev/null; then
        log_error "Docker is not installed"
        return 1
    fi

    # Check Docker daemon is running
    if ! docker info &>/dev/null 2>&1; then
        log_error "Docker daemon is not running"
        return 1
    fi

    # Ensure Docker context
    ensure_docker_context

    return 0
}
