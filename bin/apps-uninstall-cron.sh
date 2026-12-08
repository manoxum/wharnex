cd "$(dirname "$(readlink -f "$0")")/.."

source bin/src/env.sh
sudo rm -rf /opt/deploy-divida
sudo rm -rf /etc/cron.d/divida-services
sudo systemctl restart cron