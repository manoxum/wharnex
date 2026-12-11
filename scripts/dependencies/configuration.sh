# Runtime paths and shipped cache environment-variable compatibility.
WHARNEX_PROJECT_STATE=$("$ROOT/scripts/project-state/location.sh" "$ROOT" --runtime)
. "$ROOT/scripts/project-state/environment.sh"
CACHE_DIR=${WHARNESS_DEPS_CACHE_DIR:-$WHARNEX_PROJECT_STATE/cache/dependencies}
NPM_CACHE=${WHARNESS_NPM_CACHE:-${HOME:-$WHARNEX_PROJECT_STATE}/.cache/wharness-npm}
