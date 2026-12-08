cd "$(dirname "$(readlink -f "$0")")/.."

source bin/src/env.sh
sudo rm -rf /opt/deploy-divida/bin
sudo mkdir -p /opt/deploy-divida/bin
sudo ln -s $(pwd)/bin/apps-exports.sh /opt/deploy-divida/bin/apps-exports.sh

sudo cp dockerhost/cron/divida-services /etc/cron.d/divida-services
sudo chmod 644 /etc/cron.d/divida-services
sudo systemctl restart cron

ls -lash /opt/deploy-divida/bin