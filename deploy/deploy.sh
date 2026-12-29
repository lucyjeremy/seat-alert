#!/bin/bash
# 내 컴퓨터의 Git Bash에서 실행한다. 서버를 새로 만들어서 가상 컴퓨터에 올리고 다시 켠다.
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/connection.sh

./server/gradlew -p server clean bootJar --console=plain
scp "${SSH_OPTIONS[@]}" server/build/libs/seat-alert-server-*-SNAPSHOT.jar "$SERVER:seat-alert.jar"
scp "${SSH_OPTIONS[@]}" deploy/Caddyfile "$SERVER:Caddyfile"

ssh "${SSH_OPTIONS[@]}" "$SERVER" '
	# 새 파일로 안 켜지면 바로 되돌릴 수 있게 전 파일을 남겨둔다.
	sudo test ! -f /opt/seat-alert/seat-alert.jar || sudo cp /opt/seat-alert/seat-alert.jar /opt/seat-alert/previous.jar
	sudo install -o root -g seatalert -m 640 seat-alert.jar /opt/seat-alert/seat-alert.jar && rm seat-alert.jar
	sudo systemctl restart seat-alert
	# Caddy 설정이 틀렸으면 전 설정을 그대로 쓴다.
	if caddy validate --adapter caddyfile --config Caddyfile > /dev/null 2>&1; then
		sudo install -m 644 Caddyfile /etc/caddy/Caddyfile && sudo systemctl reload caddy
	else
		echo "Caddyfile이 잘못돼서 바꾸지 않았어요."
	fi
	rm -f Caddyfile
	for i in $(seq 60); do
		if curl -fs -o /dev/null http://127.0.0.1:8080/api/courses; then echo "서버가 켜졌어요."; exit 0; fi
		sleep 2
	done
	echo "서버가 안 켜졌어요. 마지막 기록:"
	sudo journalctl -u seat-alert -n 40 --no-pager
	exit 1
'
