#!/bin/bash
# 새로 만든 가상 컴퓨터(Ubuntu 24.04)에서 처음 한 번 실행한다. 다시 실행해도 괜찮다.
# deploy 폴더를 통째로 올린 다음: sudo bash deploy/setup.sh
set -euo pipefail
cd "$(dirname "$0")"

# 메모리가 1GB뿐이라, 모자랄 때 대신 쓸 자리를 저장 공간에 만든다.
if [ ! -f /swapfile ]; then
	fallocate -l 1G /swapfile
	chmod 600 /swapfile
	mkswap /swapfile
	swapon /swapfile
	echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 자바 26과 Caddy는 만든 곳에서 바로 받는다. 열쇠로 진짜인지 확인한다.
curl -fsSL https://packages.adoptium.net/artifactory/api/gpg/key/public \
	| gpg --dearmor --yes -o /usr/share/keyrings/adoptium.gpg
echo 'deb [signed-by=/usr/share/keyrings/adoptium.gpg] https://packages.adoptium.net/artifactory/deb noble main' \
	> /etc/apt/sources.list.d/adoptium.list
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
	| gpg --dearmor --yes -o /usr/share/keyrings/caddy.gpg
echo 'deb [signed-by=/usr/share/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main' \
	> /etc/apt/sources.list.d/caddy.list
apt-get update
apt-get install -y temurin-26-jre caddy

# 서버만 쓰는 계정. 로그인은 못 한다.
id seatalert &> /dev/null || useradd --system --shell /usr/sbin/nologin seatalert
install -d -o root -g seatalert -m 750 /opt/seat-alert

install -m 644 seat-alert.service /etc/systemd/system/seat-alert.service
install -m 755 set-db-password.sh /usr/local/bin/set-db-password
install -m 644 Caddyfile /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable seat-alert
systemctl reload caddy
echo '준비가 끝났어요.'
