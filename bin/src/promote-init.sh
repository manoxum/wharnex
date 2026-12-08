#!/bin/bash
# promote-init.sh - Init command and Dockerfile generators

# Create or update promote.yml with standard configuration
# If file exists, adds missing fields only (merge mode)
# If force=true, always overwrites
create_promote_yml() {
    local force="${1:-false}"
    local interactive="${2:-false}"

    # Interactive mode - always ask for values regardless of file existence
    if [ "$interactive" = true ]; then
        log_step "Configuring" "promote.yml interactively"

        # Read existing values if file exists
        local existing_stages=""
        local existing_current_stage=""
        local existing_profile=""
        local existing_project=""
        local existing_compose_files=""

        if [ -f "promote.yml" ]; then
            existing_stages=$(grep -A 10 "^stages:" promote.yml 2>/dev/null | grep "^\s*-" | sed 's/^\s*-\s*//' | tr '\n' ',' | sed 's/,$//')
            existing_current_stage=$(grep "^current_stage:" promote.yml 2>/dev/null | cut -d: -f2 | xargs)
            existing_profile=$(grep "^profile:" promote.yml 2>/dev/null | cut -d: -f2 | xargs)
            existing_project=$(grep "^project:" promote.yml 2>/dev/null | cut -d: -f2 | xargs)
            existing_compose_files=$(grep -A 10 "^compose_files:" promote.yml 2>/dev/null | grep "^\s*-" | sed 's/^\s*-\s*//' | tr '\n' ',' | sed 's/,$//')
        fi

        # Set defaults
        local stages="${existing_stages:-main,dev,test,prod}"
        local current_stage="${existing_current_stage:-main}"
        local profile="${existing_profile:-build}"
        local project="${existing_project:-flowcore-deploy}"
        local compose_files="${existing_compose_files:-docker-compose.yml}"

        # Ask for values with current defaults
        log_info "Enter stages (comma-separated, current: $stages):"
        read -r stages_input
        if [ -n "$stages_input" ]; then
            stages="$stages_input"
        fi

        log_info "Enter current stage (current: $current_stage):"
        read -r current_stage_input
        if [ -n "$current_stage_input" ]; then
            current_stage="$current_stage_input"
        fi

        log_info "Enter profile (current: $profile):"
        read -r profile_input
        if [ -n "$profile_input" ]; then
            profile="$profile_input"
        fi

        log_info "Enter project name (current: $project):"
        read -r project_input
        if [ -n "$project_input" ]; then
            project="$project_input"
        fi

        # Only ask for compose_files if it's already defined in the file
        if [ -n "$existing_compose_files" ]; then
            log_info "Enter compose files (comma-separated, current: $compose_files):"
            read -r compose_files_input
            if [ -n "$compose_files_input" ]; then
                compose_files="$compose_files_input"
            fi
        fi

        # If force=true, recreate entire file; otherwise update existing fields
        if [ "$force" = true ] || [ ! -f "promote.yml" ]; then
            log_step "Creating" "promote.yml"
            # Convert comma-separated stages to YAML list
            echo "stages:" > promote.yml
            IFS=',' read -ra STAGE_ARRAY <<< "$stages"
            for stage in "${STAGE_ARRAY[@]}"; do
                echo "  - ${stage// /}" >> promote.yml
            done

            cat >> promote.yml << EOF

# Current active stage
current_stage: $current_stage

# Default profile for builds
profile: $profile

# Project name (used for image naming)
project: $project

# Docker Compose files to use (excludes 'run' command)
# Define which compose files the promote commands should use (build, publish, etc.)
compose_files:
EOF
            # Add compose files as YAML list
            IFS=',' read -ra COMPOSE_ARRAY <<< "$compose_files"
            for cf in "${COMPOSE_ARRAY[@]}"; do
                echo "  - ${cf// /}" >> promote.yml
            done

            cat >> promote.yml << 'EOF'

# Secrets should be declared using: bin/promote declare secret <name> [--type <type>] [--length <length>]
secrets:
EOF
            log_success "promote.yml created"
        else
            log_step "Updating" "promote.yml"
            # Update existing fields using simpler approach

            # Update stages - remove old stages section and add new one
            # Create temp file without stages section
            local temp_file
            temp_file=$(mktemp)

            # Copy everything except the stages section
            awk '/^stages:/ {skip=1; next} skip && /^[^ ]/ {skip=0} !skip {print}' promote.yml > "$temp_file"

            # Write new stages at the beginning
            echo "stages:" > promote.yml
            IFS=',' read -ra STAGE_ARRAY <<< "$stages"
            for stage in "${STAGE_ARRAY[@]}"; do
                echo "  - ${stage// /}" >> promote.yml
            done

            # Append the rest of the file
            cat "$temp_file" >> promote.yml
            rm "$temp_file"

            # Update current_stage
            if grep -q "^current_stage:" promote.yml; then
                sed -i "s/^current_stage:.*/current_stage: $current_stage/" promote.yml
            else
                echo "current_stage: $current_stage" >> promote.yml
            fi

            # Update profile
            if grep -q "^profile:" promote.yml; then
                sed -i "s/^profile:.*/profile: $profile/" promote.yml
            else
                echo "profile: $profile" >> promote.yml
            fi

            # Update project
            if grep -q "^project:" promote.yml; then
                sed -i "s/^project:.*/project: $project/" promote.yml
            else
                echo "project: $project" >> promote.yml
            fi

            # Update compose_files
            if grep -q "^compose_files:" promote.yml; then
                # Remove old compose_files section and add new one
                local temp_compose
                temp_compose=$(mktemp)
                awk '/^compose_files:/ {skip=1; next} skip && /^[^ ]/ {skip=0} !skip {print}' promote.yml > "$temp_compose"
                
                # Add new compose_files section at the end
                {
                    echo ""
                    echo "# Docker Compose files to use (excludes 'run' command)"
                    echo "compose_files:"
                    IFS=',' read -ra COMPOSE_ARRAY <<< "$compose_files"
                    for cf in "${COMPOSE_ARRAY[@]}"; do
                        echo "  - ${cf// /}"
                    done
                } >> "$temp_compose"
                mv "$temp_compose" promote.yml
            else
                # Add compose_files section
                {
                    echo ""
                    echo "# Docker Compose files to use (excludes 'run' command)"
                    echo "compose_files:"
                    IFS=',' read -ra COMPOSE_ARRAY <<< "$compose_files"
                    for cf in "${COMPOSE_ARRAY[@]}"; do
                        echo "  - ${cf// /}"
                    done
                } >> promote.yml
            fi

            log_success "promote.yml updated"

            # Show summary of changes
            echo ""
            log_header "Summary of changes:"
            log_info "  stages: $stages"
            log_info "  current_stage: $current_stage"
            log_info "  profile: $profile"
            log_info "  project: $project"
            log_info "  compose_files: $compose_files"
        fi
        return 0
    fi

    # Non-interactive mode
    # If file doesn't exist or force=true, create from template
    if [ ! -f "promote.yml" ] || [ "$force" = true ]; then
        log_step "Creating" "promote.yml"
        cat > promote.yml << 'EOF'
stages:
  - main
  - dev
  - test
  - prod

# Current active stage
current_stage: main

# Default profile for builds
profile: build

# Project name (used for image naming)
project: flowcore-deploy

# Secrets should be declared using: bin/promote declare secret <name> [--type <type>] [--length <length>]
secrets:
EOF
        log_success "promote.yml created"
        return 0
    fi

    # Merge mode: add missing fields to existing file
    log_step "Updating" "promote.yml (adding missing fields)"
    local updated=0

    # Check and add missing top-level fields
    if ! grep -q "^stages:" promote.yml 2>/dev/null; then
        log_info "  Adding missing field: stages"
        cat >> promote.yml << 'EOF'

stages:
  - main
  - dev
  - test
  - prod
EOF
        updated=1
    fi

    if ! grep -q "^current_stage:" promote.yml 2>/dev/null; then
        log_info "  Adding missing field: current_stage"
        cat >> promote.yml << 'EOF'

# Current active stage
current_stage: main
EOF
        updated=1
    fi

    if ! grep -q "^profile:" promote.yml 2>/dev/null; then
        log_info "  Adding missing field: profile"
        cat >> promote.yml << 'EOF'

# Default profile for builds
profile: build
EOF
        updated=1
    fi

    if ! grep -q "^project:" promote.yml 2>/dev/null; then
        log_info "  Adding missing field: project"
        cat >> promote.yml << 'EOF'

# Project name (used for image naming)
project: flowcore-deploy
EOF
        updated=1
    fi

    if ! grep -q "^secrets:" promote.yml 2>/dev/null; then
        log_info "  Adding missing field: secrets"
        cat >> promote.yml << 'EOF'

# Secrets should be declared using: bin/promote declare secret <name> [--type <type>] [--length <length>]
secrets:
EOF
        updated=1
    fi

    if [ $updated -eq 1 ]; then
        log_success "promote.yml updated with missing fields"
    else
        log_info "promote.yml already has all required fields"
    fi

    return 0
}

cmd_init() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'EOF'
Usage: bin/promote init [--force] [--config-only]

Initialize a new promote project structure:
  - Prompts for Docker Hub username and creates DOCKERHUB file
  - Creates promote.yml with default stages
  - Creates .env.example with environment variables (includes DOCKERHUB)
  - Creates docker-compose.yml and docker-compose.base.yml
  - Auto-discovers services with Dockerfile in subdirectories

Options:
  --force         Overwrite existing files
  --config-only   Only create/update promote.yml (skip other files)
EOF
        exit 0
    fi

    local force=false
    local config_only=false

    while [[ $# -gt 0 ]]; do
        case $1 in
            --force)
                force=true
                shift
                ;;
            --config-only)
                config_only=true
                shift
                ;;
            *)
                log_error "Unknown option: $1"
                log_info "Usage: bin/promote init [--force] [--config-only]"
                exit 1
                ;;
        esac
    done

    # If config-only mode, just create/update promote.yml and exit
    if [ "$config_only" = true ]; then
        log_header "Updating promote.yml configuration"
        create_promote_yml "$force" "true"
        log_success "promote.yml updated successfully"
        exit 0
    fi

    log_header "Initializing promote project structure"

    # Check if files already exist
    local existing_files=()
    if [ -f "promote.yml" ] && [ "$force" = false ]; then
        existing_files+=("promote.yml")
    fi
    if [ -f ".env.example" ] && [ "$force" = false ]; then
        existing_files+=(".env.example")
    fi
    if [ -f "docker-compose.yml" ] && [ "$force" = false ]; then
        existing_files+=("docker-compose.yml")
    fi
    if [ -f "docker-compose.base.yml" ] && [ "$force" = false ]; then
        existing_files+=("docker-compose.base.yml")
    fi

    if [ ${#existing_files[@]} -gt 0 ]; then
        log_error "Files already exist: ${existing_files[*]}"
        log_info "Use --force to overwrite"
        exit 1
    fi

    # Ask for Docker Hub username
    local dockerhub_user=""
    if [ -f "DOCKERHUB" ] && [ "$force" = false ]; then
        dockerhub_user=$(cat DOCKERHUB)
        log_info "Using existing DOCKERHUB file: $dockerhub_user"
    else
        log_info "Enter your Docker Hub username (or press Enter to skip):"
        read -r dockerhub_user

        if [ -n "$dockerhub_user" ]; then
            log_step "Creating" "DOCKERHUB file"
            echo "$dockerhub_user" > DOCKERHUB
            log_success "DOCKERHUB file created with username: $dockerhub_user"
        else
            log_warning "No Docker Hub username provided. You can create DOCKERHUB file manually later."
            dockerhub_user="your-dockerhub-username"
        fi
    fi

    # Create promote.yml
    create_promote_yml "$force" || true

    # Discover services with Dockerfile or detectable project types FIRST
    log_step "Discovering" "services in subdirectories"
    local services=()
    local service_dirs=()
    local service_types=()  # Track project type for Dockerfile generation

    # Search in direct subdirectories and service/* subdirectories
    local search_dirs=()
    
    # Direct subdirectories
    for dir in */; do
        search_dirs+=("$dir")
    done
    
    # service/* subdirectories
    if [ -d "service" ]; then
        for dir in service/*/; do
            search_dirs+=("$dir")
        done
    fi

    for dir in "${search_dirs[@]}"; do
        local service_name=$(basename "$dir")
        local service_type=""
        
        # Skip if already added
        local already_found=false
        for s in "${services[@]}"; do
            if [ "$s" = "$service_name" ]; then
                already_found=true
                break
            fi
        done
        [ "$already_found" = true ] && continue
        
        # Check for existing Dockerfile
        if [ -f "${dir}Dockerfile" ]; then
            service_type="existing"
            services+=("$service_name")
            service_dirs+=("$dir")
            service_types+=("$service_type")
            log_info "Found service with Dockerfile: $service_name"
        # Detect project type and create Dockerfile
        elif [ -f "${dir}package.json" ]; then
            # Check for NestJS backend
            if grep -q '"@nestjs/core"' "${dir}package.json" 2>/dev/null || \
               grep -q '"nest"' "${dir}package.json" 2>/dev/null || \
               [ -f "${dir}nest-cli.json" ]; then
                service_type="nestjs"
            # Check for Vite/React frontend
            elif grep -q '"vite"' "${dir}package.json" 2>/dev/null || \
                 [ -f "${dir}vite.config.ts" ] || [ -f "${dir}vite.config.js" ]; then
                service_type="vite"
            # Check for Next.js
            elif grep -q '"next"' "${dir}package.json" 2>/dev/null; then
                service_type="nextjs"
            # Generic Node.js
            else
                service_type="nodejs"
            fi
            
            services+=("$service_name")
            service_dirs+=("$dir")
            service_types+=("$service_type")
            log_info "Detected $service_type service: $service_name"
        fi
    done

    if [ ${#services[@]} -eq 0 ]; then
        log_warning "No services found in subdirectories"
    fi

    # Create .env.example with discovered service ports
    log_step "Creating" ".env.example"
    local port_counter=3200
    local project_name=$(basename "$(pwd)")
    cat > .env.example << EOF
# ============================================
# Docker Image Configuration
# ============================================
DOCKERHUB=$dockerhub_user
PROJECT=$project_name
PROFILE=main
STAGE=main
VERSION=v1.0.0

# Node Environment (development | production)
NODE_ENV=production

# ============================================
# Port Configuration - Services
# ============================================
EOF
    # Add service ports
    for i in "${!services[@]}"; do
        local service="${services[$i]}"
        local service_env_name=$(echo "$service" | tr '[:lower:]' '[:upper:]' | sed 's/-/_/g')
        echo "${service_env_name}_PORT=$port_counter" >> .env.example
        port_counter=$((port_counter + 1))
    done
    
    cat >> .env.example << 'EOF'

# ============================================
# JWT Secrets (CHANGE THESE IN PRODUCTION!)
# ============================================
JWT_INTERNAL_SECRET=change_me_internal_jwt_secret_min_32_chars
JWT_PUBLIC_SECRET=change_me_public_jwt_secret_min_32_chars
JWT_INTERNAL_EXPIRES_IN=1h
JWT_PUBLIC_EXPIRES_IN=1h
JWT_INTERNAL_REFRESH_EXPIRES_IN=30d
JWT_PUBLIC_REFRESH_EXPIRES_IN=30d

# ============================================
# Email Configuration
# ============================================
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@example.com
SMTP_PASS=your_email_password
SMTP_FROM="App <noreply@example.com>"

# ============================================
# Application Configuration
# ============================================
APPLICATION_DOMAIN=app.local
APPLICATION_NAME=Application
APPLICATION_SUPPORT_MAIL=support@app.com
APPLICATION_LOGO=/assets/logo.png
APPLICATION_PAGE_ACTIVATION=/activate
APPLICATION_PAGE_RECOVER=/recover

# ============================================
# Admin Configuration
# ============================================

# ============================================
# GraphQL Configuration
# ============================================
ACTIVE_INTROSPECTION=true
EOF
    log_success ".env.example created"

    # Create docker-compose.services.yml (services with image + networks only)
    log_step "Creating" "docker-compose.base.yml"
    cat > docker-compose.services.yml << 'EOF'
services:
EOF

    # Add discovered services to docker-compose.services.yml (image + networks only, no build, no ports)
    for i in "${!services[@]}"; do
        local service="${services[$i]}"
        local service_name=$(echo "$service" | sed 's/-/_/g')

        cat >> docker-compose.services.yml << EOF

  # Service: $service
  $service_name:
    image: \${DOCKERHUB}/private:\${PROJECT}-${service_name}-\${STAGE}-\${VERSION}
    restart: unless-stopped
    networks:
      domains:
        aliases:
          - ${service_name}.dom
      wnet:
        aliases:
          - "\${STAGE}.${service_name}.app.wnet"
      dbnet:
        aliases:
          - "\${STAGE}.${service_name}.app.dbnet"
EOF
        log_info "Added service to base: $service_name"
    done

    # Add networks section
    cat >> docker-compose.services.yml << 'EOF'

networks:
  domains:
  wnet: { external: true }
  dbnet: { external: true }
EOF
    log_success "docker-compose.base.yml created"

    # Create docker-compose.yml (build context only for discovered services)
    log_step "Creating" "docker-compose.yml"
    cat > docker-compose.yml << 'EOF'
services:
EOF

    # Add discovered services to docker-compose.yml (build only)
    for i in "${!services[@]}"; do
        local service="${services[$i]}"
        local dir="${service_dirs[$i]}"
        local stype="${service_types[$i]}"
        local service_name=$(echo "$service" | sed 's/-/_/g')
        
        # Generate Dockerfile if needed
        if [ "$stype" != "existing" ]; then
            log_step "Generating" "Dockerfile for $service ($stype)"
            generate_dockerfile "$dir" "$stype" "$service_name"
            if [ $? -eq 0 ]; then
                log_success "Dockerfile created for $service"
            else
                log_warning "Could not create Dockerfile for $service"
            fi
        fi

        cat >> docker-compose.yml << EOF

  $service_name:
    build:
      context: ./$dir
      dockerfile: Dockerfile
EOF
        log_info "Added service to compose: $service_name ($stype)"
    done

    log_success "docker-compose.yml created"

    # Create VERSION file
    log_step "Creating" "VERSION file"
    echo "v1.0.0" > VERSION
    log_success "VERSION file created"

    # Create bin directory structure if it doesn't exist
    if [ ! -d "bin/src" ]; then
        log_step "Creating" "bin/src directory structure"
        mkdir -p bin/src
        log_success "bin/src directory created"
    fi

    log_header "Initialization complete!"
    log_info "Next steps:"
    log_info "  1. Copy .\ to .env and update values"
    log_info "  2. Review and customize docker-compose files"
    log_info "  3. Run: bin/promote build"
    log_info "  4. Run: bin/promote publish"
}
