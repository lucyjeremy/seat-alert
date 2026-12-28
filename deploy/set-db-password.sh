#!/bin/bash
# DB 비밀번호를 서버의 .env에 넣고 서버를 다시 켠다. 친 글자는 화면에 보이지 않는다.
set -euo pipefail
ENV_FILE=/opt/seat-alert/.env

IFS= read -rsp 'MySQL 비밀번호를 붙여넣고 엔터: ' password
echo
if [ -z "$password" ]; then
	echo '아무것도 안 들어왔어요. 다시 실행해 주세요.'
	exit 1
fi

# .env는 \를 특별한 글자로 읽는다. 두 번 써야 \ 한 글자가 된다.
password=${password//\\/\\\\}
temp=$(mktemp /opt/seat-alert/.env.XXXXXX)
trap 'rm -f "$temp"' EXIT
grep -v '^DB_PASSWORD=' "$ENV_FILE" > "$temp" || true
printf 'DB_PASSWORD=%s\n' "$password" >> "$temp"
chown root:seatalert "$temp"
chmod 640 "$temp"
mv "$temp" "$ENV_FILE"

systemctl restart seat-alert
echo '넣었어요. 서버를 다시 켜는 중이에요.'
