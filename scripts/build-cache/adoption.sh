# Adoption of an existing fingerprinted build; sourced by build-cache.sh.
can_adopt_previous_build() {
  component=$1
  deps_stamp="$WHARNEX_PROJECT_STATE/cache/dependencies/$component.sha256"
  [ -f "$BASELINE_STAMP" ] || return 1
  [ -f "$deps_stamp" ] || return 1
  [ ! "$deps_stamp" -nt "$BASELINE_STAMP" ] || return 1
  output_ready "$component" || return 1
  if has_newer_inputs "$component" "$BASELINE_STAMP"; then return 1; fi
  return 0
}
