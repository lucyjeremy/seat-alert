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

	private static final String[] TOPICS = { "달빛", "고양이", "빗소리", "종이접기", "우주여행", "동네 빵집", "새벽 산책", "바닷가" };
	private static final String[] SUBJECTS = { "글쓰기", "철학", "경영", "통계", "심리학", "디자인", "회화", "음향학" };
	private static final String[] DAYS = { "월수", "화목", "수금" };
	private static final String[] TIMES = { "09:00-10:15", "10:30-11:45", "13:30-14:45", "15:00-16:15" };

	// 과목 이름은 주제와 분야를 붙여 만들어서, 이보다 많이 만들면 이름이 모자란다.
	static final int MAX_COUNT = TOPICS.length * SUBJECTS.length;

	private FakeCourses() {
	}

	// seed가 같으면 언제 만들어도 똑같은 과목이 나온다.
	static List<Course> create(int count, long seed) {
		if (count < 0 || count > MAX_COUNT) {
			throw new IllegalArgumentException("가짜 과목 수는 0에서 " + MAX_COUNT + " 사이여야 해요: " + count);
		}

		Faker faker = new Faker(Locale.KOREAN, new Random(seed));
		List<Course> courses = new ArrayList<>();
		Set<String> usedNames = new HashSet<>();

		while (courses.size() < count) {
			String name = faker.selection().oneOf(TOPICS) + " " + faker.selection().oneOf(SUBJECTS);
			if (!usedNames.add(name)) {
				continue;
			}

			String code = "DEMO%03d".formatted(100 + usedNames.size());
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

		return new Course(code, section, name, category, professor, schedule, 3, capacity, seatsLeft);
	}
}
