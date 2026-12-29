package com.seatalert.course;

import java.time.Duration;
import java.util.List;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatalert.cache.SharedCache;

@RestController
public class CourseController {

	// 과목은 학기마다 한 번 바뀐다. 수천 개를 매번 다시 보내지 않게 브라우저와 Vercel이 10분 동안 갖고 있게 한다.
	private static final Duration KEEP = Duration.ofMinutes(10);

	private final CourseRepository courseRepository;

	public CourseController(CourseRepository courseRepository) {
		this.courseRepository = courseRepository;
	}

	@GetMapping("/api/courses")
	public ResponseEntity<List<CourseResponse>> list() {
		List<CourseResponse> courses = courseRepository.findAllByOrderByCodeAscSectionAsc().stream()
				.map(CourseResponse::from)
				.toList();
		// 아직 과목이 없으면 갖고 있지 않게 한다. 막 넣은 과목이 10분 동안 안 보일 수 있다.
		if (courses.isEmpty()) {
			return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(courses);
		}
		return SharedCache.ok(courses, KEEP, KEEP);
	}
}
