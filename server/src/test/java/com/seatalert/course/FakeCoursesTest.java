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
	void 꽉_찬_과목과_자리_있는_과목이_모두_있다() {
		assertThat(courses).anyMatch(course -> course.getSeatsLeft() == 0);
		assertThat(courses).anyMatch(course -> course.getSeatsLeft() > 0);
	}
}
