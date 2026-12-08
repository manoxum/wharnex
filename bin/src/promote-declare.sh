#!/bin/bash
# promote-declare.sh - Declare configuration fields in promote.yml

cmd_declare() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]] || [[ -z "$1" ]]; then
        show_declare_help
        exit 0
    fi

    local type="$1"
    shift

    case "$type" in
        secret)
            cmd_declare_secret "$@"
            ;;
        *)
            log_error "Unknown declare type: $type"
            log_info "Supported types: secret"
            show_declare_help
            exit 1
            ;;
    esac
}

cmd_declare_secret() {
    if [[ "$1" == "--help" ]] || [[ "$1" == "-h" ]] || [[ -z "$1" ]]; then
        cat << 'EOF'
Usage: bin/promote declare secret <name> [--type <type>] [--length <length>] [--force]

Declare a secret in promote.yml.

Arguments:
  name              Name of the secret (e.g., POSTGRES_PASSWORD)

Options:
  --type <type>     Type of secret: password (default), secret
  --length <length> Length of generated secret (default: 32 for password, 64 for secret)
  --force           Overwrite if secret already exists

Examples:
  bin/promote declare secret POSTGRES_PASSWORD
  bin/promote declare secret JWT_INTERNAL_SECRET --type secret --length 64
  bin/promote declare secret MINIO_SECRET_KEY --type password --length 32
  bin/promote declare secret POSTGRES_PASSWORD --force
EOF
        exit 0
    fi

    local secret_name="$1"
    local secret_type="password"
    local secret_length="32"
    local force=false

    shift

    while [[ $# -gt 0 ]]; do
        case $1 in
            --type)
                secret_type="$2"
                shift 2
                ;;
            --length)
                secret_length="$2"
                shift 2
                ;;
            --force)
                force=true
                shift
                ;;
            *)
                log_error "Unknown option: $1"
                exit 1
                ;;
        esac
    done

    # Validate secret type
    if [[ "$secret_type" != "password" && "$secret_type" != "secret" ]]; then
        log_error "Invalid secret type: $secret_type (must be 'password' or 'secret')"
        exit 1
    fi

    # Check if promote.yml exists
    if [ ! -f "promote.yml" ]; then
        log_error "promote.yml not found. Run 'bin/promote init --config-only' first."
        exit 1
    fi

    # Check if secret already exists
    if grep -q "^  ${secret_name}:" promote.yml 2>/dev/null; then
        if [ "$force" = false ]; then
            log_warning "Secret '${secret_name}' already exists in promote.yml"
            log_info "Use --force to overwrite"
            exit 1
        fi
        log_info "Overwriting existing secret: ${secret_name}"
        # Remove existing secret definition (remove from the secret name line until next secret or end of secrets section)
        sed -i "/^  ${secret_name}:/,/^  [^ ]/{
            /^  ${secret_name}:/d
            /^    type:/d
            /^    length:/d
            /^  # /d
        }" promote.yml
    fi

    # Add secret to promote.yml
    log_step "Declaring" "secret: ${secret_name}"

    # Check if secrets section exists, create if not
    if ! grep -q "^secrets:" promote.yml 2>/dev/null; then
        log_info "Creating secrets section in promote.yml"
        cat >> promote.yml << 'EOF'

# Secrets should be declared using: bin/promote declare secret <name> [--type <type>] [--length <length>]
secrets:
EOF
    fi

    # Insert the secret after the secrets: line
    sed -i "/^secrets:/a\\
  # ${secret_type}\\
  ${secret_name}:\\
    type: ${secret_type}\\
    length: ${secret_length}
" promote.yml

    log_success "Secret '${secret_name}' declared in promote.yml"
}

show_declare_help() {
    cat << 'EOF'
Usage: bin/promote declare <type> [options]

Declare configuration fields in promote.yml.

Types:
  secret    Declare a secret in the secrets section

Examples:
  bin/promote declare secret POSTGRES_PASSWORD
  bin/promote declare secret JWT_INTERNAL_SECRET --type secret --length 64

For more help on a specific type:
  bin/promote declare secret --help
EOF
}
