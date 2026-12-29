#!/bin/bash
# 내 컴퓨터의 Git Bash에서 실행한다. 배포한 서버가 남긴 기록을 보여준다.
#   bash deploy/logs.sh       최근 하루의 경고와 오류만
#   bash deploy/logs.sh all   최근 200줄 모두
set -euo pipefail
cd "$(dirname "$0")"
source connection.sh

case "${1:-}" in
	all) COMMAND='sudo journalctl -u seat-alert -n 200 --no-pager -o cat' ;;
	'') COMMAND='sudo journalctl -u seat-alert --since "-1 day" --no-pager -o cat | grep -E " (WARN|ERROR) " || echo "경고도 오류도 없어요."' ;;
	*) echo '쓰는 법: bash deploy/logs.sh [all]' >&2; exit 1 ;;
esac
ssh "${SSH_OPTIONS[@]}" "$SERVER" "$COMMAND"
