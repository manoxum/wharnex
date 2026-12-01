#!/usr/bin/env sh
# Emit a launcher PATH prefix for the operator's installation toolchain.
# Keep only executable directories, never the shell environment or credentials.
wharnex_launcher_toolchain() {
  wharnex_toolchain_path=''
  for wharnex_tool in node npm go; do
    wharnex_tool_path=$(command -v "$wharnex_tool" 2>/dev/null) || continue
    case "$wharnex_tool_path" in /*) ;; *) continue ;; esac
    [ -x "$wharnex_tool_path" ] || continue
    wharnex_tool_dir=$(dirname -- "$wharnex_tool_path")
    case ":$wharnex_toolchain_path:" in
      *":$wharnex_tool_dir:"*) continue ;;
    esac
    wharnex_toolchain_path="${wharnex_toolchain_path:+$wharnex_toolchain_path:}$wharnex_tool_dir"
  done
  [ -n "$wharnex_toolchain_path" ] || return 0
  wharnex_toolchain_quoted=$(printf '%s' "$wharnex_toolchain_path" | sed "s/'/'\\\\''/g")
  printf "export PATH='%s':\"\$PATH\"\n" "$wharnex_toolchain_quoted"
}
