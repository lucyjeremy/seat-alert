package com.seatalert.course;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatalert.seat.SeatChecker;

@RestController
public class CourseController {

	private final CourseRepository courseRepository;
	private final SeatChecker seatChecker;

	public CourseController(CourseRepository courseRepository, SeatChecker seatChecker) {
		this.courseRepository = courseRepository;
		this.seatChecker = seatChecker;
	}

	@GetMapping("/api/courses")
	public List<CourseResponse> list() {
		return courseRepository.findAllByOrderByCodeAscSectionAsc().stream()
				.map(course -> CourseResponse.from(course, seatChecker.isUnknown(course.getId())))
				.toList();
	}
}
