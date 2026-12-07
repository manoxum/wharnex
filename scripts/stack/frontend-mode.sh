# Read the one public build flag without sourcing checkout configuration.
frontend_diagnostics_mode() (
  if [ "${VITE_WHARNEX_DEVELOPMENT_MODE+x}" = x ]; then
    mode=$VITE_WHARNEX_DEVELOPMENT_MODE
  elif [ -f "$1" ]; then
    mode=$(awk '
      /^[[:space:]]*(export[[:space:]]+)?VITE_WHARNEX_DEVELOPMENT_MODE[[:space:]]*=/ {
        value = $0
        sub(/^[^=]*=[[:space:]]*/, "", value)
        sub(/[[:space:]]+#.*/, "", value)
        sub(/[[:space:]]+$/, "", value)
      }
      END { print value }
    ' "$1")
  else
    mode=false
  fi

  case "$mode" in
    true|'"true"'|"'true'") printf '%s\n' true ;;
    *) printf '%s\n' false ;;
  esac
)
