#!/bin/bash
# PR에 댓글을 단다. 전에 단 같은 종류의 댓글이 있으면 새로 달지 않고 고친다.
# 쓰는 법: comment.sh 종류 파일 (GH_TOKEN, REPO, PR이 있어야 한다)
set -euo pipefail
marker="<!-- $1 -->"
body="$marker
$(cat "$2")"
id=$(gh api "repos/$REPO/issues/$PR/comments" --paginate \
	--jq ".[] | select(.user.login == \"github-actions[bot]\" and (.body | startswith(\"$marker\"))) | .id" | head -1)
if [ -n "$id" ]; then
	gh api -X PATCH "repos/$REPO/issues/comments/$id" -f body="$body" > /dev/null
else
	gh api "repos/$REPO/issues/$PR/comments" -f body="$body" > /dev/null
fi
