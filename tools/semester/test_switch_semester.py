import contextlib
import io
import os
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

from sqlalchemy import (Boolean, Column, DateTime, Float, ForeignKey, Integer, MetaData, String, Table, UniqueConstraint,
                        create_engine, event, insert, select, text)

import switch_semester as tool

EXAMPLE = Path(__file__).parent / "example"


def create_tables(engine):
    """서버의 Flyway 파일과 같은 모양의 표를 메모리 DB에 만든다."""
    metadata = MetaData()

    def make(name, *columns, unique=()):
        Table(name, metadata, Column("id", Integer, primary_key=True), *columns,
              *([UniqueConstraint(*unique)] if unique else []))

    def about():
        return [Column(name, String, nullable=False)
                for name in ("code", "section", "name", "category", "professor", "schedule")]

    make("course", *about(), Column("credits", Integer, nullable=False), Column("capacity", Integer, nullable=False),
         Column("seats_left", Integer, nullable=False), Column("seats_checked_at", DateTime),
         Column("theory_hours", Float, nullable=False, server_default="0"),
         Column("practice_hours", Float, nullable=False, server_default="0"),
         *[Column(name, String, nullable=False, server_default="") for name in tool.DETAILS.values()],
         unique=("code", "section"))
    make("device", Column("token", String, nullable=False), Column("grade", Integer))
    make("favorite", Column("device_id", ForeignKey("device.id")), Column("course_id", ForeignKey("course.id")))
    make("seat_history", Column("course_id", ForeignKey("course.id")), Column("seats_before", Integer),
         Column("seats_after", Integer), Column("changed_at", DateTime))
    make("registration_period", Column("semester", String), Column("name", String), Column("starts_at", DateTime),
         Column("ends_at", DateTime), Column("min_grade", Integer), Column("max_grade", Integer),
         Column("alerts", Boolean), Column("note", String))
    make("course_archive", Column("semester", String, nullable=False), *about(), Column("credits", Integer),
         Column("capacity", Integer), Column("favorites", Integer, nullable=False), unique=("semester", "code", "section"))
    make("seat_history_archive", Column("course_archive_id", ForeignKey("course_archive.id")),
         Column("seats_before", Integer), Column("seats_after", Integer), Column("changed_at", DateTime))
    metadata.create_all(engine)


class SwitchTest(unittest.TestCase):

    def setUp(self):
        # 깃허브에서는 서버 테스트가 만들어 둔 진짜 MySQL 표로 한 번 더 돌린다.
        url = os.environ.get("SEMESTER_TEST_DB")
        self.engine = create_engine(url or "sqlite://")
        if not url:
            event.listen(self.engine, "connect", lambda connection, _: connection.execute("pragma foreign_keys = on"))
            create_tables(self.engine)
        self.clear()
        with self.engine.begin() as connection:
            tables = MetaData()
            tables.reflect(connection)
            self.tables = tables.tables
            old = {"category": "교양", "professor": "김가상", "schedule": "월10:30-11:45", "credits": 3, "capacity": 30, "seats_left": 0}
            connection.execute(insert(self.tables["course"]), [
                {"id": 1, "code": "OLD1", "section": "001", "name": "옛날 과목", **old},
                {"id": 2, "code": "OLD1", "section": "002", "name": "옛날 과목", **old},
            ])
            connection.execute(insert(self.tables["device"]), [{"id": 1, "token": "a", "grade": 3}, {"id": 2, "token": "b", "grade": None}])
            connection.execute(insert(self.tables["favorite"]), [{"device_id": 1, "course_id": 1}, {"device_id": 2, "course_id": 1}])
            connection.execute(insert(self.tables["seat_history"]), [
                {"course_id": 2, "seats_before": 0, "seats_after": 1, "changed_at": datetime(2026, 8, 20, 1, 0)},
                {"course_id": 2, "seats_before": 1, "seats_after": 0, "changed_at": datetime(2026, 8, 20, 1, 5)},
            ])
        self.courses, _ = tool.read_courses(EXAMPLE / "courses.csv")
        self.periods = tool.read_periods(EXAMPLE / "periods.csv", "2099-1")

    def tearDown(self):
        self.clear()
        self.engine.dispose()

    def clear(self):
        with self.engine.begin() as connection:
            for table in ("seat_history_archive", "course_archive", "seat_history", "favorite", "course", "device"):
                connection.execute(text(f"delete from {table}"))
            connection.execute(text("delete from registration_period where semester = '2099-1'"))

    def rows(self, table, *names):
        with self.engine.connect() as connection:
            columns = [self.tables[table].c[name] for name in names]
            return [tuple(row) for row in connection.execute(select(*columns).order_by(self.tables[table].c.id))]

    def test_연습하면_숫자만_알려주고_아무것도_바뀌지_않는다(self):
        report = tool.run(self.engine, "2098-2", self.courses, self.periods, reset_grade=True)

        self.assertEqual(report, tool.Report(archived_courses=2, archived_histories=2, removed_favorites=2,
                                             new_courses=4, new_periods=3, reset_grades=1))
        self.assertEqual(self.rows("course", "code", "section"), [("OLD1", "001"), ("OLD1", "002")])
        self.assertEqual(len(self.rows("favorite", "id")), 2)
        self.assertEqual(self.rows("device", "grade"), [(3,), (None,)])
        self.assertEqual(self.rows("course_archive", "id"), [])

    def test_진짜로_하면_지난_학기는_보관하고_새_학기로_바뀐다(self):
        tool.run(self.engine, "2098-2", self.courses, self.periods, reset_grade=True, really=True)

        self.assertEqual(self.rows("course", "code", "section", "credits", "seats_left"),
                         [("DEMO901", "001", 3, 40), ("DEMO901", "002", 3, 40), ("DEMO902", "001", 2, 25), ("DEMO903", "001", 1, 100)])
        # 학교 조회 화면의 나머지 칸도 들어간다. 파일에 없는 칸은 비워둔다.
        self.assertEqual(self.rows("course", "language", "practice_hours", "area", "teaching_method")[1:3],
                         [("영어", 0, "교선핵심1영역", ""), ("", 2, "", "")])
        self.assertEqual(self.rows("course_archive", "semester", "section", "favorites"), [("2098-2", "001", 2), ("2098-2", "002", 0)])
        second = self.rows("course_archive", "id")[1][0]
        self.assertEqual(self.rows("seat_history_archive", "course_archive_id", "seats_before", "seats_after"),
                         [(second, 0, 1), (second, 1, 0)])
        self.assertEqual(self.rows("favorite", "id"), [])
        self.assertEqual(self.rows("seat_history", "id"), [])
        self.assertEqual(self.rows("device", "token", "grade"), [("a", None), ("b", None)])  # 기기는 남는다

        with self.assertRaisesRegex(tool.InputError, "이미 보관했어요"):
            tool.run(self.engine, "2098-2", self.courses, [], really=True)

    def test_학년은_따로_말하지_않으면_그대로_둔다(self):
        tool.run(self.engine, "2098-2", self.courses, [], really=True)

        self.assertEqual(self.rows("device", "grade"), [(3,), (None,)])

    def test_중간에_실패하면_모두_없던_일이_된다(self):
        broken = [*self.courses, self.courses[0]]  # 같은 과목이 두 번이라 넣다가 실패한다
        with self.assertRaises(Exception):
            tool.run(self.engine, "2098-2", broken, self.periods, really=True)

        self.assertEqual(self.rows("course", "code", "section"), [("OLD1", "001"), ("OLD1", "002")])
        self.assertEqual(self.rows("course_archive", "id"), [])


class CommandTest(unittest.TestCase):

    def test_지금_학기를_보관하겠다고_하면_시작하지_않는다(self):
        # 지금 학기를 보관하면 지금 찜한 것이 모두 지워진다. 비밀번호를 묻기도 전에 멈춰야 한다.
        arguments = ["switch_semester.py", "--semester", "2099-1", "--old-semester", "2099-1",
                     "--courses", str(EXAMPLE / "courses.csv"), "--user", "x"]
        with mock.patch("sys.argv", arguments), mock.patch("getpass.getpass", side_effect=AssertionError), \
                contextlib.redirect_stderr(io.StringIO()) as error:
            self.assertEqual(tool.main(), 1)
        self.assertIn("같아요", error.getvalue())


class ReadTest(unittest.TestCase):

    def read(self, content, reader):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "file.csv"
            path.write_text(content, encoding="utf-8")
            return reader(path)

    def test_고칠_곳을_모두_모아서_알려준다(self):
        with self.assertRaises(tool.InputError) as caught:
            self.read("과목번호,분반,과목명,교과구분,담당교수,강의시간,학점,정원\n"
                      "A,001,가,교양,김,월10:30-11:45,3,30\n"
                      "A,001,가,교양,김,월10:30-11:45,3,30\n"
                      "B,001,,교양,김,월10:30-11:45,3,30\n"
                      "C,001,다,교양,김,월10:30-11:45,셋,30\n", tool.read_courses)

        message = str(caught.exception)
        self.assertIn("A 001분반이 2번", message)
        self.assertIn("4번째 줄: 과목번호", message)
        self.assertIn("5번째 줄: 학점이나 정원이 숫자가 아니에요", message)

    def test_칸이_없거나_과목이_없으면_알려준다(self):
        with self.assertRaisesRegex(tool.InputError, "칸이 없어요: 분반"):
            self.read("과목번호,과목명,교과구분,담당교수,강의시간,정원\n", tool.read_courses)
        with self.assertRaisesRegex(tool.InputError, "하나도 없어요"):
            self.read("과목번호,분반,과목명,교과구분,담당교수,강의시간,정원\n", tool.read_courses)

    def test_시간을_읽을_수_없는_과목은_넣되_미리_알려준다(self):
        courses, warnings = tool.read_courses(EXAMPLE / "courses.csv")

        self.assertEqual(len(courses), 4)
        self.assertEqual(courses[3]["professor"], "미정")
        self.assertEqual(len(warnings), 1)
        self.assertIn("5번째 줄: 강의시간 '온라인'", warnings[0])

    # web/src/lib/schedule.test.ts와 같은 예시다. 한쪽 규칙을 고치면 다른 쪽도 고쳐야 한다.
    def test_화면과_똑같이_강의시간을_읽는다(self):
        for schedule in ("월수10:30-11:45(명신관418)", "화09:00-10:15(가상관101), 목13:30-14:45(가상관202)", "금 9:00 ~ 11:50"):
            self.assertTrue(tool.is_readable_schedule(schedule), schedule)
        for schedule in ("", "온라인", "시간 미정(가상관101)", "월10:30-11:45, 추후공지", "월11:45-10:30"):
            self.assertFalse(tool.is_readable_schedule(schedule), schedule)

    def test_수강신청_날짜가_이상하면_받지_않는다(self):
        header = "이름,시작,끝,최소학년,최대학년,알림\n"
        for row, message in (("2차,2099-02-20,2099-02-21 17:00,1,4,보냄", "시각은"),
                             ("2차,2099-02-20 17:00,2099-02-20 09:00,1,4,보냄", "끝이 시작보다"),
                             ("2차,2099-02-20 09:00,2099-02-20 17:00,3,5,보냄", "학년은"),
                             ("2차,2099-02-20 09:00,2099-02-20 17:00,1,4,네", "알림은")):
            with self.assertRaisesRegex(tool.InputError, message):
                self.read(header + row + "\n", lambda path: tool.read_periods(path, "2099-1"))


if __name__ == "__main__":
    unittest.main()
