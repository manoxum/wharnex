# Engine-owned transition choice; no new project creates a legacy runtime tree.
wharnex_runtime_root=$ROOT
if [ -d "$ROOT" ]; then wharnex_runtime_root=$(CDPATH='' cd -- "$ROOT" && pwd -P); fi
case "$WHARNEX_PROJECT_STATE" in
  "$wharnex_runtime_root/.harness") export WHARNEX_DEFER_PROJECT_STATE_MIGRATION=1 ;;
  *) export WHARNEX_DEFER_PROJECT_STATE_MIGRATION=0 ;;
esac
# Accept shipped path overrides, rebasing only those inside the former runtime.
wharnex_rebase_runtime_path() {
  case "$1" in
    "$ROOT/.harness"|"$ROOT/.harness/"*) printf '%s' "$WHARNEX_PROJECT_STATE${1#"$ROOT/.harness"}" ;;
    *) printf '%s' "$1" ;;
  esac
}
if [ -n "${WHARNESS_DESKTOP_USER_DATA_DIR:-}" ]; then WHARNESS_DESKTOP_USER_DATA_DIR=$(wharnex_rebase_runtime_path "$WHARNESS_DESKTOP_USER_DATA_DIR"); export WHARNESS_DESKTOP_USER_DATA_DIR; fi
if [ -n "${WHARNESS_DESKTOP_PROFILE_ROOT:-}" ]; then WHARNESS_DESKTOP_PROFILE_ROOT=$(wharnex_rebase_runtime_path "$WHARNESS_DESKTOP_PROFILE_ROOT"); export WHARNESS_DESKTOP_PROFILE_ROOT; fi
if [ -n "${WHARNESS_RUNTIME_DIR:-}" ]; then WHARNESS_RUNTIME_DIR=$(wharnex_rebase_runtime_path "$WHARNESS_RUNTIME_DIR"); export WHARNESS_RUNTIME_DIR; fi
if [ -n "${WHARNESS_BUILD_CACHE_DIR:-}" ]; then WHARNESS_BUILD_CACHE_DIR=$(wharnex_rebase_runtime_path "$WHARNESS_BUILD_CACHE_DIR"); export WHARNESS_BUILD_CACHE_DIR; fi
if [ -n "${WHARNESS_BUILD_BASELINE_STAMP:-}" ]; then WHARNESS_BUILD_BASELINE_STAMP=$(wharnex_rebase_runtime_path "$WHARNESS_BUILD_BASELINE_STAMP"); export WHARNESS_BUILD_BASELINE_STAMP; fi
if [ -n "${WHARNESS_DEPS_CACHE_DIR:-}" ]; then WHARNESS_DEPS_CACHE_DIR=$(wharnex_rebase_runtime_path "$WHARNESS_DEPS_CACHE_DIR"); export WHARNESS_DEPS_CACHE_DIR; fi
if [ -n "${WHARNESS_SOURCE_FINGERPRINT_STAMP:-}" ]; then WHARNESS_SOURCE_FINGERPRINT_STAMP=$(wharnex_rebase_runtime_path "$WHARNESS_SOURCE_FINGERPRINT_STAMP"); export WHARNESS_SOURCE_FINGERPRINT_STAMP; fi
if [ -n "${WHARNESS_DESKTOP_LOG:-}" ]; then WHARNESS_DESKTOP_LOG=$(wharnex_rebase_runtime_path "$WHARNESS_DESKTOP_LOG"); export WHARNESS_DESKTOP_LOG; fi
if [ -n "${WHARNESS_SELF_LOG:-}" ]; then WHARNESS_SELF_LOG=$(wharnex_rebase_runtime_path "$WHARNESS_SELF_LOG"); export WHARNESS_SELF_LOG; fi
