#!/bin/bash
# Configura o docker config para usar o socket do Docker Desktop

CONFIG_DIR="$(pwd)"
DOCKER_DESKTOP_SOCKET="unix:///home/${USER}/.docker/desktop/docker.sock"

# Detecta qual contexto Docker Desktop está ativo
DOCKER_HOST=$(docker context inspect desktop-linux --format '{{.Endpoints.docker.Host}}' 2>/dev/null || echo "${DOCKER_DESKTOP_SOCKET}")

# Cria o diretório de config se não existir
mkdir -p "${CONFIG_DIR}"

# Cria o config.json com o socket correto do Docker Desktop
cat > "${CONFIG_DIR}/config.json" << EOF
{
  "currentContext": "desktop-linux",
  "cliPluginsExtraDirs": [
    "/usr/lib/docker/cli-plugins",
    "/usr/libexec/docker/cli-plugins",
    "/usr/local/lib/docker/cli-plugins"
  ]
}
EOF

echo "Docker config configurado para usar Docker Desktop em: ${CONFIG_DIR}"
echo "Socket: ${DOCKER_HOST}"
