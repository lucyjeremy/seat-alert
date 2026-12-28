package com.seatalert.course;

import java.time.Instant;

// 화면에 보내는 과목 모양. web/src/types/course.ts와 칸 이름이 같아야 한다.
// seatsUnknown은 여석을 계속 못 읽고 있어서 seatsLeft를 믿을 수 없다는 뜻이다.
public record CourseResponse(Long id, String code, String section, String name, String category, String professor,
		String schedule, int credits, int capacity, int seatsLeft, Instant seatsCheckedAt, boolean seatsUnknown) {

	static CourseResponse from(Course course, boolean seatsUnknown) {
		return new CourseResponse(course.getId(), course.getCode(), course.getSection(), course.getName(),
				course.getCategory(), course.getProfessor(), course.getSchedule(), course.getCredits(),
				course.getCapacity(), course.getSeatsLeft(), course.getSeatsCheckedAt(), seatsUnknown);
	}
}
