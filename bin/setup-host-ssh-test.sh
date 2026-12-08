#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KEY_DIR="$ROOT_DIR/.local-ssh"
PUBLIC_KEY="$KEY_DIR/id_ed25519.pub"

if [[ "${EUID}" -ne 0 ]]; then
  exec sudo -E bash "$0" "$@"
fi

TARGET_USER="${SUDO_USER:-${USER}}"
TARGET_HOME="$(getent passwd "$TARGET_USER" | cut -d: -f6)"

if [[ -z "$TARGET_HOME" || ! -d "$TARGET_HOME" ]]; then
  echo "Nao foi possivel resolver a home do utilizador $TARGET_USER." >&2
  exit 1
fi

apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y openssh-server

install -d -m 700 -o "$TARGET_USER" -g "$TARGET_USER" "$TARGET_HOME/.ssh"
touch "$TARGET_HOME/.ssh/authorized_keys"
chown "$TARGET_USER:$TARGET_USER" "$TARGET_HOME/.ssh/authorized_keys"
chmod 600 "$TARGET_HOME/.ssh/authorized_keys"

if [[ -f "$PUBLIC_KEY" ]] && ! grep -qxF "$(cat "$PUBLIC_KEY")" "$TARGET_HOME/.ssh/authorized_keys"; then
  cat "$PUBLIC_KEY" >> "$TARGET_HOME/.ssh/authorized_keys"
  chown "$TARGET_USER:$TARGET_USER" "$TARGET_HOME/.ssh/authorized_keys"
fi

systemctl enable --now ssh
systemctl restart ssh

echo "OpenSSH Server ativo para $TARGET_USER."
systemctl --no-pager --full status ssh | sed -n '1,8p'
