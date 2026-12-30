"""새 학기로 바꾸는 도구.

지난 학기 과목과 자리 기록을 보관하는 표로 옮기고, 새 학기 과목과 수강신청 날짜를 넣는다.
찜은 지난 학기 과목을 가리키니 지운다. 기기, 학년, 알림 주소는 그대로 둔다.

그냥 실행하면 연습만 한다(DRY RUN). 끝까지 해본 다음 모두 없던 일로 되돌리고, 무엇이 바뀔지만 보여준다.
진짜로 바꾸려면 --really를 붙인다. 쓰는 법은 README.md에 있다.
"""

import argparse
import csv
import getpass
import re
import sys
from collections import Counter
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import URL, MetaData, create_engine, delete, func, insert, literal, select, update

TABLES = ["course", "seat_history", "favorite", "registration_period", "device", "course_archive", "seat_history_archive"]
BATCH = 1000  # 한 번에 넣는 줄 수

# 파일에 있으면 넣고, 없으면 비워두는 칸. 학교 조회 화면의 칸 이름과 course 표의 칸 이름
DETAILS = {
    "강의형태": "class_type",
    "영역": "area",
    "이수단계": "level",
    "교수법": "teaching_method",
    "언어": "language",
    "진로/산학연계": "career_link",
    "수강자격": "eligibility",
    "수강유의사항": "remarks",
    "주관학과": "department",
    "P/F": "pass_fail",
    "학점교류생수강불가": "exchange_blocked",
    "과목 난이도": "difficulty",
    "특성화영역1": "special_area1",
    "특성화영역2": "special_area2",
    "특성화영역3": "special_area3",
}

DAYS_AND_TIME = re.compile(r"[월화수목금토일]+\s*(\d{1,2}):(\d{2})\s*[-~]\s*(\d{1,2}):(\d{2})")


class InputError(Exception):
    """파일에 고칠 곳이 있다는 뜻. 고칠 곳을 모두 모아서 알려준다."""


@dataclass
class Report:
    archived_courses: int
    archived_histories: int
    removed_favorites: int
    new_courses: int
    new_periods: int
    reset_grades: int


def read_courses(path):
    """새 학기 과목 파일을 읽는다. 칸 이름은 학교 조회 화면과 같다."""
    rows, errors, warnings = [], [], []
    for number, row in read_csv(path, ["과목번호", "분반", "과목명", "교과구분", "담당교수", "강의시간", "정원"], errors):
        # 학점은 '3/3/0'처럼 이론, 실습과 한 칸에 들어 있을 수 있다. 맨 앞이 학점이다.
        hours = (row.get("학점/이론/실습") or row.get("학점") or "").split("/")
        credits = to_int(hours[0])
        capacity = to_int(row["정원"])
        if credits is None or capacity is None:
            errors.append(f"{number}번째 줄: 학점이나 정원이 숫자가 아니에요")
            continue
        course = {
            "code": row["과목번호"],
            "section": row["분반"],
            "name": row["과목명"],
            "category": row["교과구분"],
            "professor": row["담당교수"] or "미정",
            "schedule": row["강의시간"] or "시간 미정",
            "credits": credits,
            "capacity": capacity,
            "seats_left": to_int(row.get("여석") or "0") or 0,
            "theory_hours": to_float(hours[1]) if len(hours) > 1 else 0,
            "practice_hours": to_float(hours[2]) if len(hours) > 2 else 0,
            **{column: row.get(name) or "" for name, column in DETAILS.items()},
        }
        if not (course["code"] and course["section"] and course["name"] and course["category"]):
            errors.append(f"{number}번째 줄: 과목번호, 분반, 과목명, 교과구분은 비어 있으면 안 돼요")
        if row["강의시간"] and not is_readable_schedule(row["강의시간"]):
            warnings.append(f"{number}번째 줄: 강의시간 '{row['강의시간']}'을 읽을 수 없어서 빈 시간 찾기에 안 나와요")
        rows.append(course)

    counts = Counter((row["code"], row["section"]) for row in rows)
    errors += [f"{code} {section}분반이 {count}번 나와요" for (code, section), count in counts.items() if count > 1]
    if not rows and not errors:
        errors.append("과목이 하나도 없어요")
    raise_if_any(path, errors)
    return rows, warnings


def read_periods(path, semester):
    """수강신청 날짜 파일을 읽는다. 시각은 한국 시각이다."""
    rows, errors = [], []
    for number, row in read_csv(path, ["이름", "시작", "끝", "최소학년", "최대학년", "알림"], errors):
        try:
            starts_at, ends_at = (datetime.strptime(row[key], "%Y-%m-%d %H:%M") for key in ("시작", "끝"))
        except ValueError:
            errors.append(f"{number}번째 줄: 시각은 '2027-02-18 09:00'처럼 적어야 해요")
            continue
        min_grade, max_grade = to_int(row["최소학년"]), to_int(row["최대학년"])
        if starts_at >= ends_at:
            errors.append(f"{number}번째 줄: 끝이 시작보다 빨라요")
        if min_grade is None or max_grade is None or not 1 <= min_grade <= max_grade <= 4:
            errors.append(f"{number}번째 줄: 학년은 1에서 4 사이여야 해요")
        if row["알림"] not in ("보냄", "안 보냄"):
            errors.append(f"{number}번째 줄: 알림은 '보냄'이나 '안 보냄'이어야 해요")
        rows.append({
            "semester": semester,
            "name": row["이름"],
            "starts_at": starts_at,
            "ends_at": ends_at,
            "min_grade": min_grade,
            "max_grade": max_grade,
            "alerts": row["알림"] == "보냄",
            "note": row.get("조건") or None,
        })
    raise_if_any(path, errors)
    return rows


def switch(connection, old_semester, courses, periods, reset_grade):
    """자료를 바꾼다. 여기서는 확정하지 않는다. 부른 쪽이 확정하거나 되돌린다."""
    metadata = MetaData()
    metadata.reflect(connection, only=TABLES)  # 표의 모양은 DB에서 읽는다. 여기에 또 적어두지 않는다.
    course, history, favorite, period, device, course_archive, history_archive = (metadata.tables[t] for t in TABLES)

    if connection.scalar(select(func.count()).where(course_archive.c.semester == old_semester)):
        raise InputError(f"{old_semester} 학기는 이미 보관했어요. 새 학기로 이미 바꾼 것 같아요.\n"
                         "수강신청 날짜만 넣으려면 이 도구를 쓰지 말고 README.md의 '날짜만 넣기'를 보세요.")

    # 1. 지난 학기 과목을 옮긴다. 찜은 누가 했는지 빼고 수만 남긴다.
    copied = ["code", "section", "name", "category", "professor", "schedule", "credits", "capacity"]
    favorites = select(func.count()).where(favorite.c.course_id == course.c.id).scalar_subquery()
    archived_courses = connection.execute(insert(course_archive).from_select(
        ["semester", *copied, "favorites"],
        select(literal(old_semester), *(course.c[name] for name in copied), favorites),
    )).rowcount

    # 2. 자리 기록을 옮긴 과목에 이어 붙인다.
    changes = ["seats_before", "seats_after", "changed_at"]
    archived_histories = connection.execute(insert(history_archive).from_select(
        ["course_archive_id", *changes],
        select(course_archive.c.id, *(history.c[name] for name in changes))
        .join(course, course.c.id == history.c.course_id)
        .join(course_archive, (course_archive.c.code == course.c.code) & (course_archive.c.section == course.c.section))
        .where(course_archive.c.semester == old_semester)
        .order_by(history.c.id),
    )).rowcount

    # 3. 지난 학기 것을 비우고 새 학기 것을 넣는다.
    connection.execute(delete(history))
    removed_favorites = connection.execute(delete(favorite)).rowcount
    connection.execute(delete(course))
    for start in range(0, len(courses), BATCH):
        connection.execute(insert(course), courses[start:start + BATCH])
    if periods:
        connection.execute(insert(period), periods)

    # 4. 1학기에는 학년이 올라가니 다시 고르게 한다.
    reset_grades = 0
    if reset_grade:
        reset_grades = connection.execute(
            update(device).where(device.c.grade.is_not(None)).values(grade=None)).rowcount

    return Report(archived_courses, archived_histories, removed_favorites, len(courses), len(periods), reset_grades)


def run(engine, old_semester, courses, periods, reset_grade=False, really=False):
    """끝까지 해본 다음, really일 때만 확정한다. 중간에 하나라도 실패하면 모두 없던 일이 된다."""
    with engine.connect() as connection:
        try:
            report = switch(connection, old_semester, courses, periods, reset_grade)
        except BaseException:
            connection.rollback()
            raise
        if really:
            connection.commit()
        else:
            connection.rollback()
        return report


def read_csv(path, required, errors):
    """엑셀에서 저장한 CSV도 읽는다. (줄 번호, 앞뒤 빈칸을 뺀 줄)을 하나씩 돌려준다."""
    with open(path, encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        missing = [name for name in required if name not in (reader.fieldnames or [])]
        if missing:
            errors.append(f"칸이 없어요: {', '.join(missing)}")
            return
        for number, row in enumerate(reader, start=2):
            yield number, {key: (value or "").strip() for key, value in row.items() if key}


def is_readable_schedule(schedule):
    """화면의 빈 시간 찾기가 읽을 수 있는 강의시간인지. web/src/lib/schedule.ts의 parseSchedule과 규칙이 같아야 한다."""
    without_rooms = re.sub(r"\([^)]*\)", " ", schedule)
    times = [[int(part) for part in time] for time in DAYS_AND_TIME.findall(without_rooms)]
    rest = DAYS_AND_TIME.sub(" ", without_rooms)
    return bool(times) and not re.search(r"[^\s,/]", rest) and all(h1 * 60 + m1 < h2 * 60 + m2 for h1, m1, h2, m2 in times)


def to_int(text):
    try:
        return int(text)
    except ValueError:
        return None


def to_float(text):
    try:
        return float(text)
    except ValueError:
        return 0


def raise_if_any(path, errors):
    if errors:
        shown = "\n".join(f"  - {error}" for error in errors[:20])
        more = f"\n  ... 그 밖에 {len(errors) - 20}개" if len(errors) > 20 else ""
        raise InputError(f"{path}에 고칠 곳이 있어요.\n{shown}{more}")


def main():
    parser = argparse.ArgumentParser(description="새 학기로 바꾼다. --really가 없으면 연습만 한다.")
    parser.add_argument("--semester", required=True, help="새 학기. 예: 2027-1")
    parser.add_argument("--old-semester", required=True, help="보관할 지난 학기. 예: 2026-2")
    parser.add_argument("--courses", required=True, help="새 학기 과목 CSV")
    parser.add_argument("--periods", help="수강신청 날짜 CSV. 공지가 아직이면 빼도 된다")
    parser.add_argument("--reset-grade", action="store_true", help="모두 학년을 다시 고르게 한다. 1학기로 바꿀 때 쓴다")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=3307, help="ssh로 이어둔 문 번호")
    parser.add_argument("--user", required=True, help="DB 계정")
    parser.add_argument("--database", default="seatalert")
    parser.add_argument("--no-tls", action="store_true", help="시험용 DB에만 쓴다")
    parser.add_argument("--really", action="store_true", help="연습이 아니라 진짜로 바꾼다")
    args = parser.parse_args()

    try:
        # 지금 학기를 보관하겠다고 적으면 지금 찜한 것이 모두 지워진다.
        if args.semester == args.old_semester:
            raise InputError("--semester와 --old-semester가 같아요. 보관할 지난 학기와 새 학기를 다르게 적어주세요.")
        courses, warnings = read_courses(args.courses)
        periods = read_periods(args.periods, args.semester) if args.periods else []
        print(f"읽은 과목 {len(courses):,}개, 수강신청 기간 {len(periods)}개")
        for warning in warnings[:10]:
            print(f"  참고: {warning}")
        if len(warnings) > 10:
            print(f"  참고: 그 밖에 {len(warnings) - 10}개")

        if args.really and input(f"{args.old_semester}를 보관하고 {args.semester}로 바꿔요. 새 학기를 똑같이 적어주세요: ") != args.semester:
            print("다르게 적어서 그만뒀어요. 바뀐 것은 없어요.")
            return 1

        password = getpass.getpass("DB 비밀번호 (화면에 안 보여요): ")
        url = URL.create("mysql+pymysql", args.user, password, args.host, args.port, args.database, {"charset": "utf8mb4"})
        # ssh로 이어서 접속하면 주소가 127.0.0.1이라 인증서의 이름과 다르다. 잠그기만 하고 이름은 보지 않는다.
        options = {} if args.no_tls else {"connect_args": {"ssl": {"check_hostname": False, "verify_mode": "none"}}}
        report = run(create_engine(url, **options), args.old_semester, courses, periods, args.reset_grade, args.really)
    except InputError as error:
        print(error, file=sys.stderr)
        return 1

    print("바꿨어요." if args.really else "연습이에요. 바뀐 것은 없어요. 진짜로 하면 이렇게 돼요.")
    print(f"  보관할 과목 {report.archived_courses:,}개, 자리 기록 {report.archived_histories:,}개")
    print(f"  지울 찜 {report.removed_favorites:,}개")
    print(f"  넣을 과목 {report.new_courses:,}개, 수강신청 기간 {report.new_periods}개")
    if args.reset_grade:
        print(f"  학년을 다시 고를 기기 {report.reset_grades:,}대")
    return 0


if __name__ == "__main__":
    sys.exit(main())
