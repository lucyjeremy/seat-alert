package com.seatalert.course;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

class FakeCoursesTest {

	// 만들 수 있는 이름(64개)보다 훨씬 많이 만들어 본다.
	private static final int COUNT = 1000;

	private final List<Course> courses = FakeCourses.create(COUNT, 1);

	@Test
	void 과목번호와_분반이_겹치지_않는다() {
		assertThat(courses).hasSize(COUNT);
		assertThat(courses).extracting(course -> course.getCode() + "-" + course.getSection()).doesNotHaveDuplicates();
	}

	@Test
	void 여석은_0부터_정원_사이다() {
		assertThat(courses).allSatisfy(course -> assertThat(course.getSeatsLeft()).isBetween(0, course.getCapacity()));
	}

	@Test
	void 과목이_40개만_있어도_조건마다_고를_것이_골고루_있다() {
		List<Course> few = FakeCourses.create(40, 1);
		assertThat(few).extracting(Course::getCategory).contains("교양필수", "교선핵심", "전공필수", "전공선택", "교직");
		assertThat(few).extracting(course -> course.getDetails().classType()).contains("대면", "원격(사이버)");
		assertThat(few).extracting(course -> course.getDetails().language()).contains("", "영어");
		assertThat(few).extracting(course -> course.getDetails().department()).hasSizeGreaterThan(3);
	}

	@Test
	void 꽉_찬_과목과_자리_있는_과목이_모두_있다() {
		assertThat(courses).anyMatch(course -> course.getSeatsLeft() == 0);
		assertThat(courses).anyMatch(course -> course.getSeatsLeft() > 0);
	}
}
