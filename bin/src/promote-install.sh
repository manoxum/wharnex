#!/bin/bash
# promote-install.sh - Install common infrastructure services
# Templates are loaded from bin/src/repo/<servicename>.yml

# Get repo directory (where service templates live)
REPO_DIR="${DOCKER_CLI_HOME}/src/repo"

# ============================================================================
# YAML PARSER (lightweight, no jq dependency for YAML)
# ============================================================================

# Extract a top-level key value from YAML (simple single-line values)
yaml_get_value() {
    local file="$1"
    local key="$2"
    grep "^${key}:" "$file" | head -1 | sed "s/^${key}: *//;s/^[\"']//;s/[\"'] *$//" | xargs
}

# Extract a multi-line block under a top-level key (indented content)
yaml_get_block() {
    local file="$1"
    local key="$2"
    local in_block=false
    local first_line=true
    
    while IFS= read -r line; do
        if [[ "$line" =~ ^${key}: ]]; then
            in_block=true
            continue
        fi
        if [ "$in_block" = true ]; then
            # Stop when we hit another top-level key (no indentation)
            if [[ "$line" =~ ^[a-zA-Z] ]] && [[ ! "$line" =~ ^[[:space:]] ]]; then
                break
            fi
            # Skip empty lines at start of block
            [ -z "$line" ] && [ "$first_line" = true ] && continue
            first_line=false
            echo "$line"
        fi
    done < "$file"
}

# Extract list items under a key (lines starting with "  - ")
yaml_get_list() {
    local file="$1"
    local key="$2"
    local in_block=false
    
    while IFS= read -r line; do
        if [[ "$line" =~ ^[[:space:]]*${key}: ]]; then
            in_block=true
            continue
        fi
        if [ "$in_block" = true ]; then
            if [[ "$line" =~ ^[a-zA-Z] ]] && [[ ! "$line" =~ ^[[:space:]] ]]; then
                break
            fi
            if [[ "$line" =~ ^[[:space:]]+- ]]; then
                echo "$line"
            fi
        fi
    done < "$file"
}

# Extract default version from versions section
yaml_get_default_version() {
    local file="$1"
    grep -A 1 "^versions:" "$file" | grep "default:" | sed 's/.*default: *//' | xargs
}

# ============================================================================
# INSTALL COMMAND
# ============================================================================

cmd_install() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        show_install_help
        exit 0
    fi

    local service_names=()

    while [[ $# -gt 0 ]]; do
        case $1 in
            --list)
                show_available_services
                exit 0
                ;;
            *)
                service_names+=("$1")
                shift
                ;;
        esac
    done

    if [ ${#service_names[@]} -eq 0 ]; then
        log_error "No service specified. Use --list to see available services."
        exit 1
    fi

    # Validate all services have templates
    for svc in "${service_names[@]}"; do
        if [ ! -f "${REPO_DIR}/${svc}.yml" ]; then
            log_error "Unknown service: $svc"
            log_info "Use 'bin/promote install --list' to see available services"
            exit 1
        fi
    done

    # Check docker-compose.services.yml exists
    if [ ! -f "docker-compose.base.yml" ]; then
        log_error "docker-compose.base.yml not found. Run 'bin/promote init' first."
        exit 1
    fi

    for svc in "${service_names[@]}"; do
        install_infra_service "$svc"
    done
}

install_infra_service() {
    local svc="$1"
    local template="${REPO_DIR}/${svc}.yml"

    # Check if already installed
    if grep -q "^  ${svc}:" docker-compose.services.yml 2>/dev/null; then
        log_warning "$svc is already installed in docker-compose.base.yml"
        return 0
    fi

    log_step "Installing" "$svc"

    # Parse template
    local service_block
    service_block=$(yaml_get_block "$template" "service")
    
    local ports_block
    ports_block=$(yaml_get_list "$template" "ports")
    
    local env_block
    env_block=$(yaml_get_block "$template" "env")

    # Handle version selection
    local default_version
    default_version=$(yaml_get_default_version "$template")
    default_version="${default_version:-latest}"
    
    local available_versions
    available_versions=$(yaml_get_list "$template" "available")
    
    local selected_version="$default_version"
    
    if [ -n "$available_versions" ]; then
        log_info "  Available versions:"
        while IFS= read -r ver_line; do
            [ -z "$ver_line" ] && continue
            local ver=$(echo "$ver_line" | sed 's/.*- //' | xargs)
            echo "    - $ver"
        done <<< "$available_versions"
        
        local prompt_msg="    Select version [${default_version}]: "
        local user_version
        if [ -t 0 ]; then
            read -r -p "$prompt_msg" user_version
        else
            log_info "    Using default version: ${default_version}"
            user_version=""
        fi
        
        if [ -n "$user_version" ]; then
            selected_version="$user_version"
        fi
    fi
    
    # Replace __VERSION__ placeholder in service block
    service_block=$(echo "$service_block" | sed "s/__VERSION__/${selected_version}/g")

    # Extract volume names from service block
    local volume_names=""
    while IFS= read -r line; do
        if [[ "$line" =~ ^[[:space:]]+-[[:space:]]+([a-zA-Z_][a-zA-Z0-9_]*): ]]; then
            volume_names+="${BASH_REMATCH[1]} "
        fi
    done <<< "$service_block"

    # Add service to docker-compose.services.yml (before networks section)
    local tmp_file=$(mktemp)
    local found_networks=false
    
    while IFS= read -r line; do
        if [[ "$line" =~ ^networks: ]] && [ "$found_networks" = false ]; then
            found_networks=true
            # Insert service before networks
            echo "" >> "$tmp_file"
            echo "  # Infrastructure: $svc" >> "$tmp_file"
            echo "  ${svc}:" >> "$tmp_file"
            # Write service block with 4-space indentation (2 base + 2 for service content)
            while IFS= read -r svc_line; do
                [ -z "$svc_line" ] && continue
                # Remove leading 2 spaces from YAML block and re-add 4 for compose nesting
                local trimmed=$(echo "$svc_line" | sed 's/^  //')
                echo "    $trimmed" >> "$tmp_file"
            done <<< "$service_block"
        fi
        echo "$line" >> "$tmp_file"
    done < docker-compose.services.yml

    # Add volumes to volumes section (or create it)
    if [ -n "$volume_names" ]; then
        local tmp_vols=$(mktemp)
        local volumes_added=false
        
        while IFS= read -r line; do
            echo "$line" >> "$tmp_vols"
            
            if [[ "$line" =~ ^volumes: ]] && [ "$volumes_added" = false ]; then
                volumes_added=true
                for vol in $volume_names; do
                    if ! grep -q "^  ${vol}:" "$tmp_vols" 2>/dev/null; then
                        echo "  ${vol}:" >> "$tmp_vols"
                    fi
                done
            fi
        done < "$tmp_file"
        
        if [ "$volumes_added" = false ]; then
            echo "" >> "$tmp_vols"
            echo "volumes:" >> "$tmp_vols"
            for vol in $volume_names; do
                echo "  ${vol}:" >> "$tmp_vols"
            done
        fi
        
        mv "$tmp_vols" docker-compose.services.yml
        rm -f "$tmp_file"
    else
        mv "$tmp_file" docker-compose.services.yml
    fi

    # Add ports to docker-compose.yml
    if [ -n "$ports_block" ]; then
        if ! grep -q "^  ${svc}:" docker-compose.yml 2>/dev/null; then
            echo "" >> docker-compose.yml
            echo "  ${svc}:" >> docker-compose.yml
            echo "    ports:" >> docker-compose.yml
            while IFS= read -r port_line; do
                [ -z "$port_line" ] && continue
                # Re-indent: remove 2 leading spaces, add 4
                local trimmed=$(echo "$port_line" | sed 's/^  //')
                echo "    $trimmed" >> docker-compose.yml
            done <<< "$ports_block"
        fi
    fi

    # Add env vars interactively - ask user for each value
    local resolved_envs=""
    if [ -n "$env_block" ]; then
        log_info "  Configure environment variables (Enter to use default):"
        while IFS= read -r env_line; do
            [ -z "$env_line" ] && continue
            local env_key=$(echo "$env_line" | cut -d= -f1 | xargs)
            local env_default=$(echo "$env_line" | cut -d= -f2-)
            
            # Skip if already present in .env.example
            if grep -q "^${env_key}=" .env.example 2>/dev/null; then
                continue
            fi
            
            # Prompt user with default value
            local prompt_msg="    ${env_key}"
            [ -n "$env_default" ] && prompt_msg+=" [${env_default}]"
            prompt_msg+=": "
            
            local user_value
            if [ -t 0 ]; then
                # Interactive terminal
                read -r -p "$prompt_msg" user_value
            else
                # Piped/non-interactive - use default
                log_info "    ${env_key}=${env_default} (default)"
                user_value="$env_default"
            fi
            
            # Use default if user pressed Enter
            if [ -z "$user_value" ]; then
                user_value="$env_default"
            fi
            
            # Store resolved value
            resolved_envs+="${env_key}=${user_value}"$'\n'
        done <<< "$env_block"
    fi

    # Add resolved env vars to .env.example
    if [ -n "$resolved_envs" ] && [ -f ".env.example" ]; then
        while IFS= read -r resolved_line; do
            [ -z "$resolved_line" ] && continue
            local rkey=$(echo "$resolved_line" | cut -d= -f1 | xargs)
            if ! grep -q "^${rkey}=" .env.example 2>/dev/null; then
                echo "$resolved_line" >> .env.example
            fi
        done <<< "$resolved_envs"
    fi

    # Add resolved env vars to .env
    if [ -n "$resolved_envs" ] && [ -f ".env" ]; then
        while IFS= read -r resolved_line; do
            [ -z "$resolved_line" ] && continue
            local rkey=$(echo "$resolved_line" | cut -d= -f1 | xargs)
            if ! grep -q "^${rkey}=" .env 2>/dev/null; then
                echo "$resolved_line" >> .env
            fi
        done <<< "$resolved_envs"
    fi

    log_success "$svc installed successfully"
    log_info "  Added to docker-compose.base.yml"
    [ -n "$ports_block" ] && log_info "  Ports added to docker-compose.yml"
    [ -n "$env_block" ] && log_info "  Env vars added to .env.example"
}

show_available_services() {
    log_header "Available infrastructure services"
    echo ""

    # Scan repo directory for templates and group by category
    local current_cat=""
    local cat_services=""
    
    for template in "${REPO_DIR}"/*.yml; do
        [ ! -f "$template" ] && continue
        local svc_name=$(basename "$template" .yml)
        local category=$(yaml_get_value "$template" "category")
        local description=$(yaml_get_value "$template" "description")
        
        if [ "$category" != "$current_cat" ]; then
            if [ -n "$current_cat" ]; then
                echo "     $cat_services"
                echo ""
                cat_services=""
            fi
            echo "  📦 ${category}:"
            current_cat="$category"
        fi
        
        if [ -n "$cat_services" ]; then
            cat_services="$cat_services    $svc_name"
        else
            cat_services="$svc_name"
        fi
    done
    
    # Print last category
    if [ -n "$cat_services" ]; then
        echo "     $cat_services"
        echo ""
    fi

    echo "Usage: bin/promote install <service> [service2 ...]"
    echo "Example: bin/promote install postgres redis minio"
}

show_install_help() {
    cat << 'HELPEOF'
Usage: bin/promote install <service> [service2 ...]

Install common infrastructure services into the project.
Services are added to docker-compose.base.yml with proper
configuration (image, environment, volumes, healthcheck, networks).

Service templates are located in: bin/src/repo/<servicename>.yml

Options:
  --list    List all available services

Examples:
  bin/promote install postgres redis           # Install multiple
  bin/promote install --list                   # List all available
  bin/promote install postgres                 # Install single

To add a new service, create a YAML template in bin/src/repo/<name>.yml
with the following structure:

  name: <service-name>
  category: <category>
  description: <short description>
  service:
    image: <image:tag>
    environment:
      KEY: ${VAR:-default}
    volumes:
      - volname:/path
    healthcheck:
      test: ["CMD", "cmd"]
      interval: 5s
      timeout: 5s
      retries: 10
    networks:
      domains:
        aliases:
          - <name>.dom
      wnet:
        aliases:
          - "${STAGE}.<name>.app.wnet"
  ports:
    - "${<NAME>_PORT:-port}:port"
  env:
    <NAME>_PORT=port
    <NAME>_VAR=default
HELPEOF
}
