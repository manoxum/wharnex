#!/bin/bash
# promote-env.sh - Environment file management and secret generation

# ============================================================================
# SECRET GENERATION
# ============================================================================

generate_secret() {
    local type="${1:-password}"
    local length="${2:-32}"

    case "$type" in
        password)
            generate_random_string "$length" "A-Za-z0-9!@#%*"
            ;;
        secret|key|token)
            generate_random_hex "$length"
            ;;
        *)
            generate_random_string "$length" "A-Za-z0-9"
            ;;
    esac
}

generate_random_string() {
    local length="$1"
    local charset="${2:-A-Za-z0-9}"

    if command -v openssl &>/dev/null; then
        local bytes=$(( length * 2 ))
        openssl rand -base64 "$bytes" | tr -dc "$charset" | head -c "$length"
    elif [ -r /dev/urandom ]; then
        tr -dc "$charset" < /dev/urandom | head -c "$length"
    else
        local result=""
        for ((i=0; i<length; i++)); do
            result+=$(printf "%c" "$(( RANDOM % 26 + 65 ))")
        done
        echo "$result"
    fi
}

generate_random_hex() {
    local length="$1"

    if command -v openssl &>/dev/null; then
        openssl rand -hex "$(( length / 2 ))" | head -c "$length"
    elif [ -r /dev/urandom ]; then
        od -A n -t x -N "$(( length / 2 ))" /dev/urandom | tr -d ' \n' | head -c "$length"
    else
        local result=""
        for ((i=0; i<length; i++)); do
            result+=$(printf "%x" "$(( RANDOM % 16 ))")
        done
        echo "$result"
    fi
}

# ============================================================================
# PARSE SECRETS FROM PROMOTE.YML
# ============================================================================

parse_secrets() {
    local yml_file="${1:-promote.yml}"

    if [ ! -f "$yml_file" ]; then
        log_error "promote.yml not found"
        return 1
    fi

    local in_secrets=false
    local current_key=""
    local stype=""
    local slength=""

    while IFS= read -r line; do
        if [[ "$line" =~ ^secrets: ]]; then
            in_secrets=true
            continue
        fi

        if [ "$in_secrets" = true ] && [[ "$line" =~ ^[a-zA-Z] ]] && [[ ! "$line" =~ ^[[:space:]] ]]; then
            break
        fi

        if [ "$in_secrets" = true ]; then
            if [[ "$line" =~ ^[[:space:]]+([A-Z_]+):$ ]] || [[ "$line" =~ ^[[:space:]]+([A-Z_]+):[[:space:]]*$ ]]; then
                current_key="${BASH_REMATCH[1]}"
                stype=""
                slength=""
            fi

            if [[ "$line" =~ type:[[:space:]]*([a-zA-Z]+) ]] && [ -n "$current_key" ]; then
                stype="${BASH_REMATCH[1]}"
            fi

            if [[ "$line" =~ length:[[:space:]]*([0-9]+) ]] && [ -n "$current_key" ]; then
                slength="${BASH_REMATCH[1]}"
                echo "${current_key}:${stype:-password}:${slength:-32}"
                current_key=""
            fi
        fi
    done < "$yml_file"
}

# ============================================================================
# ENV COMMAND
# ============================================================================

cmd_env() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]]; then
        cat << 'HELPEOF'
Usage: bin/promote env generate <env-name>

Generate a .env.<env-name> file from .env.example, replacing
secret values with cryptographically secure generated values.

Secrets are defined in promote.yml under the 'secrets' section.

Options:
  --force    Overwrite existing env file

Examples:
  bin/promote env generate dev          # Creates .env.dev
  bin/promote env generate prod         # Creates .env.prod
  bin/promote env generate local        # Creates .env.local
  bin/promote env generate --force dev  # Overwrites .env.dev
HELPEOF
        exit 0
    fi

    local subcmd="${1:-}"
    shift 2>/dev/null || true

    case "$subcmd" in
        generate)
            cmd_env_generate "$@"
            ;;
        *)
            log_error "Unknown env subcommand: ${subcmd:-}"
            log_info "Usage: bin/promote env generate <env-name>"
            exit 1
            ;;
    esac
}

cmd_env_generate() {
    local force=false
    local env_name=""

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --force)
                force=true
                shift
                ;;
            *)
                env_name="$1"
                shift
                ;;
        esac
    done

    if [ -z "$env_name" ]; then
        log_error "Environment name required"
        log_info "Usage: bin/promote env generate <env-name>"
        exit 1
    fi

    local env_file=".env.${env_name}"

    if [ ! -f ".env.example" ]; then
        log_error ".env.example not found. Run 'bin/promote init' first."
        exit 1
    fi

    if [ -f "$env_file" ] && [ "$force" = false ]; then
        log_error "${env_file} already exists. Use --force to overwrite."
        exit 1
    fi

    # Parse secrets from promote.yml
    local secrets_list
    secrets_list=$(parse_secrets "promote.yml")

    if [ -z "$secrets_list" ]; then
        log_warning "No secrets defined in promote.yml"
    fi

    log_step "Generating" "${env_file}"

    # Build associative array of secret keys -> generated values
    declare -A generated_secrets
    while IFS=: read -r skey stype slength; do
        [ -z "$skey" ] && continue
        local generated
        generated=$(generate_secret "$stype" "$slength")
        generated_secrets["$skey"]="$generated"
        log_info "Generated secret: $skey (${stype}, ${slength} chars)"
    done <<< "$secrets_list"

    # Generate env file from .env.example
    local total_secrets=0
    local replaced_secrets=0

    while IFS= read -r line; do
        # Pass comments and empty lines as-is
        if [[ "$line" =~ ^# ]] || [[ -z "$line" ]]; then
            echo "$line"
            continue
        fi

        # Parse KEY=value
        local key
        key=$(echo "$line" | cut -d= -f1 | xargs)

        # Check if this key is a secret
        if [ -n "${generated_secrets[$key]:-}" ]; then
            echo "${key}=${generated_secrets[$key]}"
            ((replaced_secrets++)) || true
        else
            # Keep original value from .env.example
            echo "$line"
        fi

        ((total_secrets++)) || true
    done < .env.example > "$env_file"

    log_success "${env_file} generated"
    log_info "  Secrets generated: ${replaced_secrets}"
    log_info "  Total variables: ${total_secrets}"
    log_info "  Review and customize non-secret values as needed"
}
