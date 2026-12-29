#!/bin/bash
# 학생이 처음 받는 화면 파일의 크기를 합치기 전과 비교해서 표로 만든다. 받을 때처럼 압축한 크기로 잰다.
# 쓰는 법: bundle-size.sh 전의_dist 지금의_dist
set -euo pipefail
size() { cat "$1"/assets/*."$2" 2> /dev/null | gzip -9 | wc -c; }
row() {
	local before after
	before=$(size "$1" "$3")
	after=$(size "$2" "$3")
	awk -v name="$4" -v b="$before" -v a="$after" \
		'BEGIN { printf "| %s | %.1fKB | %.1fKB | %+.1fKB |\n", name, b / 1024, a / 1024, (a - b) / 1024 }'
}
echo '### 화면 파일 크기'
echo
echo '| 파일 | 합치기 전 | 이 PR | 차이 |'
echo '| --- | --- | --- | --- |'
row "$1" "$2" js JavaScript
row "$1" "$2" css CSS
