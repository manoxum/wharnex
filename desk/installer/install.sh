#!/usr/bin/env bash
# Instalador do Wharnex Desk para Linux (sem Docker), POR UTILIZADOR: o backend corre como o utilizador
# (HOME, git, ssh, projetos). Copia o pacote, prepara dependências/segredos/base de dados (launcher --bootstrap),
# regista a unidade systemd --user e o atalho .desktop.
#
#   ./installer/install.sh                 instala em ~/.local/opt/wharnex-desk (dados em ~/.local/share/wharnex-desk)
# Opções:
#   --prefix DIR           pasta de instalação (omissão ~/.local/opt/wharnex-desk)
#   --payload DIR          pacote a instalar (omissão: a pasta acima de installer/)
#   --no-systemd           não regista a unidade systemd --user (o launcher arranca os serviços diretamente)
#   --no-bootstrap         não descarrega dependências nem inicializa a base agora (acontece no primeiro arranque)
#   --no-start             regista mas não arranca os serviços
#   --uninstall [--purge]  remove unidade/atalhos (com --purge também a pasta e TODOS os dados do utilizador)
set -euo pipefail

SELF=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
PREFIX=""; PAYLOAD="$SELF/.."; SYSTEMD=1; BOOT=1; START=1; UNINSTALL=0; PURGE=0
while [ $# -gt 0 ]; do
  case "$1" in
    --prefix) PREFIX=$2; shift ;; --payload) PAYLOAD=$2; shift ;;
    --no-systemd) SYSTEMD=0; START=0 ;; --no-bootstrap) BOOT=0 ;; --no-start) START=0 ;;
    --uninstall) UNINSTALL=1 ;; --purge) PURGE=1 ;;
    -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
    *) echo "Opção desconhecida: $1" >&2; exit 2 ;;
  esac
  shift
done
[ "$(id -u)" != 0 ] || { echo "Não execute como root: a instalação é por utilizador." >&2; exit 1; }

XDG_DATA=${XDG_DATA_HOME:-$HOME/.local/share}; XDG_CFG=${XDG_CONFIG_HOME:-$HOME/.config}
ROOT=${PREFIX:-$HOME/.local/opt/wharnex-desk}; DATA=$XDG_DATA/wharnex-desk
UNIT_DIR=$XDG_CFG/systemd/user; UNIT=$UNIT_DIR/wharnex-desk.service
DESKTOP_FILE=$XDG_DATA/applications/wharnex-desk.desktop
BIN_LINK=$HOME/.local/bin/wharnex-desk
say() { echo "==> $*"; }

if [ "$UNINSTALL" = 1 ]; then
  systemctl --user disable --now wharnex-desk.service 2>/dev/null || true
  rm -f "$UNIT" "$DESKTOP_FILE" "$BIN_LINK" "$XDG_DATA/icons/hicolor/scalable/apps/wharnex-desk.svg"
  systemctl --user daemon-reload 2>/dev/null || true
  if [ "$PURGE" = 1 ]; then rm -rf "$ROOT" "$DATA"; say "Removidos $ROOT e $DATA"; else say "Mantidos $ROOT e $DATA (use --purge para os apagar)"; fi
  exit 0
fi

PAYLOAD=$(cd "$PAYLOAD" && pwd)
[ -x "$PAYLOAD/wharnex-desk" ] || { echo "Pacote inválido: $PAYLOAD/wharnex-desk não existe (corra scripts/build-linux.sh ou extraia o .tar.gz da release)." >&2; exit 1; }
say "ROOT=$ROOT DATA=$DATA"
mkdir -p "$ROOT"
if [ "$PAYLOAD" != "$(cd "$ROOT" && pwd)" ]; then
  # Substitui apenas o conteúdo da aplicação; os dados do utilizador vivem em $DATA
  (cd "$PAYLOAD" && tar -cf - .) | (cd "$ROOT" && tar -xpf -)
fi
chmod 755 "$ROOT/wharnex-desk"

# Variáveis só quando se foge às omissões (o launcher deriva DATA de $XDG_DATA_HOME)
ENVLINES="Environment=WHARNEX_DESK_ROOT=$ROOT"

if [ "$BOOT" = 1 ]; then
  say "A preparar dependências, segredos e base de dados (pode descarregar ~80 MB)"
  WHARNEX_DESK_ROOT="$ROOT" "$ROOT/wharnex-desk" --bootstrap
fi

if [ "$SYSTEMD" = 1 ]; then
  mkdir -p "$UNIT_DIR"
  cat > "$UNIT" <<UNITEOF
[Unit]
Description=Wharnex Desk (serviços locais)

[Service]
Type=simple
$ENVLINES
WorkingDirectory=$ROOT
ExecStart=$ROOT/wharnex-desk --services
Restart=on-failure
RestartSec=5
KillMode=mixed
TimeoutStopSec=90
NoNewPrivileges=yes

[Install]
WantedBy=default.target
UNITEOF
  systemctl --user daemon-reload
fi

mkdir -p "$(dirname "$DESKTOP_FILE")" "$(dirname "$BIN_LINK")"
sed "s|@ROOT@|$ROOT|g" "$ROOT/installer/wharnex-desk.desktop" > "$DESKTOP_FILE"
chmod 644 "$DESKTOP_FILE"
# Ícone próprio (azul, com barra de "desk"): distingue o Desk nativo do Wharnex em Docker no launcher do SO.
ICON_DIR=$XDG_DATA/icons/hicolor/scalable/apps
mkdir -p "$ICON_DIR"
install -m 0644 "$ROOT/installer/wharnex-desk.svg" "$ICON_DIR/wharnex-desk.svg"
command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -f -t "$XDG_DATA/icons/hicolor" 2>/dev/null || true
ln -sf "$ROOT/wharnex-desk" "$BIN_LINK"
command -v update-desktop-database >/dev/null && update-desktop-database "$(dirname "$DESKTOP_FILE")" 2>/dev/null || true
# Sandbox do Chromium (Electron): sem o helper setuid o Desktop corre com --no-sandbox (só carrega 127.0.0.1)

if [ "$SYSTEMD" = 1 ] && [ "$START" = 1 ]; then
  systemctl --user enable --now wharnex-desk.service
  loginctl enable-linger "$USER" 2>/dev/null || echo "Nota: 'sudo loginctl enable-linger $USER' faz os serviços arrancarem sem sessão iniciada." >&2
fi
if ! getent group docker | grep -qw "$USER"; then
  echo "Nota: o Docker é opcional (só monitorização/modo de execução 'docker'); para o usar o seu utilizador precisa de acesso ao socket do daemon (grupo docker)." >&2
fi
say "Wharnex Desk instalado. Abra-o pelo menu de aplicações ou com: $BIN_LINK"
