package com.seatalert.course;

import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

// 서버가 켜질 때 과목 표가 비어 있으면 가짜 과목을 넣는다.
// 칸이 늘기 전에 만든 가짜 과목에는 빠진 칸만 채운다. 새로 만들면 찜이 사라진다.
@Component
class FakeCourseLoader {

	private static final long SEED = 1;

	private final CourseRepository courseRepository;
	private final int count;

	FakeCourseLoader(CourseRepository courseRepository, @Value("${seat-alert.fake-course-count}") int count) {
		this.courseRepository = courseRepository;
		this.count = count;
	}

	// 서버가 접속을 받기 전에 실행된다. 늦게 넣으면 막 켜진 서버가 빈 목록을 보내줄 수 있다.
	@PostConstruct
	void load() {
		if (courseRepository.count() == 0) {
			courseRepository.saveAll(FakeCourses.create(count, SEED));
			return;
		}
		List<Course> old = courseRepository.findByCodeStartingWithAndDetailsClassType(FakeCourses.CODE, "");
		old.forEach(FakeCourses::fillDetails);
		courseRepository.saveAll(old);
	}
}
