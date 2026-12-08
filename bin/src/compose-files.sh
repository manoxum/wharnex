COMPOSE_FILES=()
COMPOSE_FOUNDS=()

add_compose_file() {
    local file="$1"
    if [ -f "$file" ] && [ -s "$file" ]; then
        COMPOSE_FILES+=( -f "$file" )
        COMPOSE_FOUNDS+=( "$file" )
    fi
}

# Get compose files from promote.yml if defined
# This is used by all commands EXCEPT 'run'
get_compose_files_from_promote_yml() {
    if [ ! -f "promote.yml" ]; then
        return 1
    fi

    # Parse compose_files section from promote.yml
    local in_compose_files=false
    local compose_files=()

    while IFS= read -r line; do
        # Check if we entered compose_files section
        if [[ "$line" =~ ^compose_files: ]]; then
            in_compose_files=true
            continue
        fi

        # Exit section when we hit another top-level key (no indentation)
        if [ "$in_compose_files" = true ] && [[ "$line" =~ ^[a-zA-Z] ]] && [[ ! "$line" =~ ^[[:space:]] ]]; then
            break
        fi

        # Parse compose file entries (lines starting with "  - ")
        if [ "$in_compose_files" = true ] && [[ "$line" =~ ^[[:space:]]+-[[:space:]]+(.+)$ ]]; then
            local file="${BASH_REMATCH[1]}"
            file=$(echo "$file" | xargs)  # trim whitespace
            if [ -n "$file" ]; then
                compose_files+=("$file")
            fi
        fi
    done < "promote.yml"

    # Return found files
    if [ ${#compose_files[@]} -gt 0 ]; then
        printf '%s\n' "${compose_files[@]}"
        return 0
    fi

    return 1
}

# Main compose file loading logic
# Priority: 1) docker-compose file list, 2) promote.yml compose_files, 3) defaults
if [ -f docker-compose ]; then
    # Legacy: read from docker-compose file list
    while read -r file || [ -n "$file" ]; do
        file=$(echo "$file" | xargs)  # remove espaços
        [[ -z "$file" || "$file" =~ ^# ]] && continue  # ignora linhas vazias ou com #
        if [ -f "$file" ]; then
            add_compose_file "${file}"
        else
            echo "Aviso: arquivo '$file' não encontrado, ignorando."
        fi
    done < docker-compose
elif compose_files=$(get_compose_files_from_promote_yml); then
    # Use compose_files from promote.yml
    while IFS= read -r file; do
        if [ -f "$file" ]; then
            add_compose_file "$file"
        else
            echo "Aviso: compose file '$file' from promote.yml não encontrado, ignorando."
        fi
    done <<< "$compose_files"
else
    # Default fallback
    for f in docker-compose.yml docker-compose.build.yml; do
        add_compose_file "$f"
    done
fi

# Verifica se existe e tem conteúdo o docker-compose.local.yml
add_compose_file "docker-compose.local.yml"

echo "Arquivos Docker Compose encontrados:"
printf '%s\n' "${COMPOSE_FOUNDS[@]}"
