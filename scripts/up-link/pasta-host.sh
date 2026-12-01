# Dedicated pasta installation contract. Sourced by up-whx-link-host.sh so the
# namespace and link helpers share the same scoped privilege/ownership boundary.
PASTA_HELPER=/opt/wharnex/libexec/wharnex-up-link-pasta
PASTA_PROFILE=/etc/apparmor.d/wharnex-up-link-pasta
PASTA_PROFILE_SOURCE="$ROOT/services/desktop/apparmor/wharnex-up-link-pasta"
PASTA_SOURCE=$(command -v pasta || true)
pasta_helper_target=$(host_path "$PASTA_HELPER")
pasta_profile_target=$(host_path "$PASTA_PROFILE")

pasta_has_apparmor() {
  [ -f "$(host_path /etc/apparmor.d/abstractions/pasta)" ]
}

pasta_probe() {
  if "$1" --version >/dev/null 2>&1; then return 0; else pasta_status=$?; fi
  printf 'up-whx-link: pasta executable probe failed: %s (exit %s). Check the AppArmor pasta profile; run make up-link-host-install.\n' "$1" "$pasta_status" >&2
  return 1
}

pasta_files_valid() {
  [ -f "$pasta_helper_target" ] && [ ! -L "$pasta_helper_target" ] && [ -x "$pasta_helper_target" ] || return 1
  [ -f "$pasta_profile_target" ] && [ ! -L "$pasta_profile_target" ] || return 1
  cmp -s "$PASTA_SOURCE" "$pasta_helper_target" || return 1
  cmp -s "$PASTA_PROFILE_SOURCE" "$pasta_profile_target" || return 1
  safe_mode "$pasta_helper_target" && safe_mode "$pasta_profile_target" || return 1
  if [ -z "$HOST_ROOT" ]; then
    [ "$(stat -c '%u' "$pasta_helper_target")" -eq 0 ] || return 1
    [ "$(stat -c '%u' "$pasta_profile_target")" -eq 0 ] || return 1
  fi
}

check_pasta_installation() {
  is_linux || return 0
  if pasta_has_apparmor; then
    pasta_files_valid && pasta_probe "$pasta_helper_target"
  else
    pasta_probe "$PASTA_SOURCE"
  fi
}

install_pasta_profile() {
  is_linux || return 0
  if ! pasta_has_apparmor; then pasta_probe "$PASTA_SOURCE"; return; fi
  if check_pasta_installation; then
    printf 'up-whx-link host setup: dedicated pasta profile and helper are ready\n'
    return 0
  fi
  [ -x "$PARSER" ] || { echo 'apparmor_parser is required for the dedicated pasta profile.' >&2; return 1; }
  if [ -z "$HOST_ROOT" ]; then
    command -v setfacl >/dev/null 2>&1 || { echo 'setfacl is required to restrict the pasta helper.' >&2; return 1; }
    "$PARSER" -Q -K "$PASTA_PROFILE_SOURCE" >/dev/null
  fi
  root_run install -d -m 0755 "$(dirname "$pasta_helper_target")" "$(dirname "$pasta_profile_target")"
  if [ -n "$HOST_ROOT" ]; then
    root_run install -m 0755 "$PASTA_SOURCE" "$pasta_helper_target"
    root_run install -m 0644 "$PASTA_PROFILE_SOURCE" "$pasta_profile_target"
  else
    root_run install -o root -g root -m 0700 "$PASTA_SOURCE" "$pasta_helper_target"
    root_run setfacl -m "u:${INSTALL_UID}:rx,m::rx" "$pasta_helper_target"
    root_run install -o root -g root -m 0644 "$PASTA_PROFILE_SOURCE" "$pasta_profile_target"
    root_run "$PARSER" -r "$pasta_profile_target"
  fi
  check_pasta_installation || { echo 'Dedicated pasta setup verification failed.' >&2; return 1; }
  printf 'up-whx-link host setup: dedicated pasta installed and verified for uid %s\n' "$INSTALL_UID"
}
