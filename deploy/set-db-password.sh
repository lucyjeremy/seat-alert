#!/bin/bash
# DB 비밀번호를 서버의 .env에 넣고 서버를 다시 켠다. 친 글자는 화면에 보이지 않는다.
set -euo pipefail
ENV_FILE=/opt/seat-alert/.env

while true; do
	IFS= read -rsp 'MySQL 비밀번호를 치고 엔터: ' password
	echo
	# 글자가 안 보여서, 한/영 키가 한글로 켜져 있어도 모르고 치기 쉽다.
	if [ -z "$password" ]; then
		echo '아무것도 안 들어왔어요. 다시 쳐 주세요.'
	elif LC_ALL=C grep -q '[^ -~]' <<< "$password"; then
		echo '한글이 섞여 있어요. 한/영 키를 한 번 누르고 다시 쳐 주세요.'
	else
		break
	fi
done

# .env는 \를 특별한 글자로 읽는다. 두 번 써야 \ 한 글자가 된다.
password=${password//\\/\\\\}
temp=$(mktemp /opt/seat-alert/.env.XXXXXX)
trap 'rm -f "$temp"' EXIT
grep -v '^DB_PASSWORD=' "$ENV_FILE" > "$temp" || true
printf 'DB_PASSWORD=%s\n' "$password" >> "$temp"
chown root:seatalert "$temp"
chmod 640 "$temp"
mv "$temp" "$ENV_FILE"

echo '넣었어요. 서버를 켜서 DB에 연결되는지 볼게요. 1분쯤 걸려요.'
since=$(date '+%F %T')
systemctl restart seat-alert
for _ in $(seq 60); do
	if curl -fs -o /dev/null http://127.0.0.1:8080/api/courses; then
		echo '됐어요! DB에 연결됐고 서버가 켜졌어요.'
		exit 0
	fi
	if journalctl -u seat-alert --since "$since" -o cat | grep -q 'Access denied'; then
		systemctl stop seat-alert
		echo '비밀번호가 달라요. 이 명령을 다시 실행해 주세요.'
		exit 1
	fi
	sleep 2
done
echo '서버가 안 켜졌어요. 마지막 기록:'
journalctl -u seat-alert -n 20 --no-pager -o cat
exit 1
