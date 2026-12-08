#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KEY_DIR="$ROOT_DIR/.local-ssh"
KEY_NAME="id_ed25519"
COMMENT="kaxafirme-local@$(hostname)"
FORCE=false

usage() {
  cat <<'USAGE'
Usage: bin/generate-local-ssh-key.sh [options]

Generate a local SSH key pair for KaxaFirme.

Options:
  --force             Replace an existing key pair.
  --name <filename>   Key filename inside .local-ssh (default: id_ed25519).
  --comment <text>    SSH key comment.
  -h, --help          Show this help.

Output:
  .local-ssh/<name>
  .local-ssh/<name>.pub
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --force)
      FORCE=true
      shift
      ;;
    --name)
      KEY_NAME="${2:-}"
      if [[ -z "$KEY_NAME" ]]; then
        echo "Missing value for --name." >&2
        exit 1
      fi
      shift 2
      ;;
    --comment)
      COMMENT="${2:-}"
      if [[ -z "$COMMENT" ]]; then
        echo "Missing value for --comment." >&2
        exit 1
      fi
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ "$KEY_NAME" == */* || "$KEY_NAME" == .* ]]; then
  echo "--name must be a filename inside .local-ssh, not a path or hidden file." >&2
  exit 1
fi

if ! command -v ssh-keygen >/dev/null 2>&1; then
  echo "ssh-keygen is required but was not found." >&2
  exit 1
fi

KEY_PATH="$KEY_DIR/$KEY_NAME"
PUBLIC_KEY_PATH="$KEY_PATH.pub"

mkdir -p "$KEY_DIR"
chmod 700 "$KEY_DIR"

if [[ -e "$KEY_PATH" || -e "$PUBLIC_KEY_PATH" ]]; then
  if [[ "$FORCE" != true ]]; then
    echo "SSH key already exists:"
    echo "  $KEY_PATH"
    echo "  $PUBLIC_KEY_PATH"
    echo
    echo "Use --force to replace it."
    exit 0
  fi

  rm -f "$KEY_PATH" "$PUBLIC_KEY_PATH"
fi

ssh-keygen -t ed25519 -a 100 -N '' -C "$COMMENT" -f "$KEY_PATH" >/dev/null
chmod 600 "$KEY_PATH"
chmod 644 "$PUBLIC_KEY_PATH"

echo "Local SSH key generated."
echo "Private key: $KEY_PATH"
echo "Public key:  $PUBLIC_KEY_PATH"
echo
echo "Public key content:"
sed -n '1p' "$PUBLIC_KEY_PATH"
