package com.seatalert.course;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.Set;

import net.datafaker.Faker;

// 가짜 과목을 지어낸다. 실제 과목 자료는 여기에 넣지 않는다.
final class FakeCourses {

	// 가짜 과목의 과목번호는 모두 이 글자로 시작한다.
	static final String CODE = "DEMO";

	private static final String[] TOPICS = { "달빛", "고양이", "빗소리", "종이접기", "우주여행", "동네 빵집", "새벽 산책", "바닷가" };
	private static final String[] SUBJECTS = { "글쓰기", "철학", "경영", "통계", "심리학", "디자인", "회화", "음향학" };
	private static final String[] DAYS = { "월수", "화목", "수금" };
	private static final String[] TIMES = { "09:00-10:15", "10:30-11:45", "13:30-14:45", "15:00-16:15" };

	// 주제와 분야를 붙여 만들 수 있는 이름의 수. 다 쓰면 뒤에 2, 3을 붙여서 또 쓴다.
	private static final int NAMES = TOPICS.length * SUBJECTS.length;

	private FakeCourses() {
	}

	// seed가 같으면 언제 만들어도 똑같은 과목이 나온다.
	static List<Course> create(int count, long seed) {
		if (count < 0) {
			throw new IllegalArgumentException("가짜 과목 수는 0보다 작을 수 없어요: " + count);
		}

		Faker faker = new Faker(Locale.KOREAN, new Random(seed));
		List<Course> courses = new ArrayList<>();
		Set<String> usedNames = new HashSet<>();

		while (courses.size() < count) {
			int round = usedNames.size() / NAMES + 1;
			String name = faker.selection().oneOf(TOPICS) + " " + faker.selection().oneOf(SUBJECTS)
					+ (round > 1 ? " " + round : "");
			if (!usedNames.add(name)) {
				continue;
			}

			String code = CODE + (100 + usedNames.size());
			String category = faker.selection().oneOf("교양", "전공");
			int sections = faker.number().numberBetween(1, 4); // 분반 1~3개
			for (int i = 1; i <= sections && courses.size() < count; i++) {
				courses.add(createSection(faker, code, "%03d".formatted(i), name, category));
			}
		}
		return courses;
	}

	private static Course createSection(Faker faker, String code, String section, String name, String category) {
		String professor = faker.name().lastName() + faker.name().firstName();
		String schedule = "%s%s(가상관%d)".formatted(faker.selection().oneOf(DAYS), faker.selection().oneOf(TIMES),
				faker.number().numberBetween(101, 420));
		int capacity = faker.number().numberBetween(4, 13) * 5; // 20~60명
		boolean full = faker.number().numberBetween(0, 10) < 4; // 열에 넷은 꽉 찬 과목
		int seatsLeft = full ? 0 : faker.number().numberBetween(1, capacity / 2);

		Course course = new Course(code, section, name, category, professor, schedule, 3, capacity, seatsLeft);
		fillDetails(course);
		return course;
	}

	// 나머지 칸을 채운다. 교과구분처럼 과목이 같으면 같아야 하는 것은 과목번호로, 나머지는 분반까지 넣어서 고른다.
	static void fillDetails(Course course) {
		Random byCourse = randomFor(course.getCode());
		Random bySection = randomFor(course.getCode() + course.getSection());
		boolean isMajor = course.getCategory().startsWith("전공");

		String category = isMajor ? pick(byCourse, "전공필수", "전공선택", "전공선택", "교직")
				: pick(byCourse, "교양필수", "교선핵심", "교선핵심", "교선일반");
		String area = switch (category) {
			case "교양필수" -> pick(byCourse, "달빛말하기", "구름읽기", "생각정리");
			case "교선핵심" -> "교선핵심%d영역".formatted(byCourse.nextInt(1, 8));
			case "교선일반" -> "교선일반";
			default -> "";
		};
		String department = isMajor ? pick(byCourse, "가상경영학부", "고양이디자인학과", "구름공학과", "달빛문학과", "우주통계학과") : "가상교양학부";
		boolean practice = byCourse.nextInt(4) == 0;
		boolean online = bySection.nextInt(8) == 0;

		course.updateInfo(category, online ? "시간 미정" : course.getSchedule(), new CourseDetails(
				online ? "원격(사이버)" : "대면",
				area,
				(isMajor ? "전공" : "교양") + "(3학점)",
				practice ? 2 : 3,
				practice ? 2 : 0,
				online ? "사이버" : sometimes(bySection, 3, "PBL", "BL", "캡스톤디자인", "프로젝트", "AL", "HL"),
				sometimes(bySection, 5, "영어", "영어", "일본어", "중국어"),
				sometimes(byCourse, 6, "진로연계", "산학연연계"),
				sometimes(byCourse, 6, "1학년만 신청할 수 있어요", "가상 기초 과목을 들은 학생만"),
				sometimes(bySection, 5, "첫 시간에 조를 나눠요", "실습 준비물이 있어요", "중간고사 대신 과제가 있어요"),
				department,
				sometimes(byCourse, 8, "P/F"),
				sometimes(byCourse, 8, "불가"),
				practice ? "실습형" : pick(byCourse, "강의형", "강의형", "토론형"),
				sometimes(byCourse, 3, "여성", "창업(창직)", "한국", "융합", "4차산업", "평화통일", "Cornerstone"),
				"",
				""));
	}

	// 글자가 같으면 늘 같은 값을 뽑는다. 큰 수를 곱하지 않으면 비슷한 과목번호끼리 거의 같은 값이 나온다.
	private static Random randomFor(String text) {
		return new Random(text.hashCode() * 0x9E3779B97F4A7C15L);
	}

	private static String pick(Random random, String... choices) {
		return choices[random.nextInt(choices.length)];
	}

	// 몇 번에 한 번만 적혀 있는 칸
	private static String sometimes(Random random, int oneIn, String... choices) {
		return random.nextInt(oneIn) == 0 ? pick(random, choices) : "";
	}
}
