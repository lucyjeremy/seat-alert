package com.seatalert.course;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional
class FakeCourseLoaderTest {

	@Autowired
	private FakeCourseLoader loader;

	@Autowired
	private CourseRepository courseRepository;

	@Test
	void 칸이_늘기_전에_만든_가짜_과목은_번호를_그대로_두고_빠진_칸만_채운다() {
		Course course = courseRepository.findAll().getFirst();
		CourseDetails details = course.getDetails();
		long count = courseRepository.count();
		course.updateInfo("교양", course.getSchedule(), CourseDetails.EMPTY);
		courseRepository.flush();

		loader.load();

		Course filled = courseRepository.findById(course.getId()).orElseThrow();
		assertThat(filled.getDetails().classType()).isEqualTo(details.classType()).isNotEmpty();
		assertThat(filled.getCategory()).isNotEqualTo("교양");
		assertThat(courseRepository.count()).isEqualTo(count);
	}

	@Test
	void 진짜_과목은_칸이_비어_있어도_지어내지_않는다() {
		Course real = courseRepository
				.save(new Course("REAL1", "001", "진짜 과목", "교선핵심", "김진짜", "월10:30-11:45", 3, 30, 0));
		courseRepository.flush();

		loader.load();

		assertThat(real.getDetails()).isEqualTo(CourseDetails.EMPTY);
	}
}
