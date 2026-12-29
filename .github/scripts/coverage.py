# JaCoCo가 잰 결과(csv)를 표로 만든다. 테스트하는 동안 한 번이라도 실행된 줄이 얼마나 되는지 보여준다.
# 쓰는 법: python3 coverage.py jacocoTestReport.csv
import collections
import csv
import sys

lines = collections.defaultdict(lambda: [0, 0])  # 묶음별 [안 돌아본 줄, 돌아본 줄]
with open(sys.argv[1], encoding="utf-8") as file:
    for row in csv.DictReader(file):
        package = row["PACKAGE"].removeprefix("com.seatalert").lstrip(".") or "(처음)"
        lines[package][0] += int(row["LINE_MISSED"])
        lines[package][1] += int(row["LINE_COVERED"])

missed = sum(m for m, _ in lines.values())
covered = sum(c for _, c in lines.values())
print("### 서버 테스트가 확인한 코드\n")
print(f"전체 {covered + missed}줄 중 **{covered / (covered + missed):.0%}**\n")
print("<details><summary>묶음별로 보기</summary>\n")
print("| 묶음 | 확인한 줄 | 비율 |\n| --- | --- | --- |")
for package, (m, c) in sorted(lines.items(), key=lambda item: item[1][1] / max(sum(item[1]), 1)):
    print(f"| {package} | {c} / {c + m} | {c / (c + m):.0%} |")
print("\n</details>")
