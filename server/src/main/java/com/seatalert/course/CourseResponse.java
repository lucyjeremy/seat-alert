package com.seatalert.course;

// 화면에 보내는 과목 모양. 학기 중에 거의 안 바뀌는 것만 담는다. 자주 바뀌는 여석은 SeatController가 따로 보낸다.
// web/src/api/courses.ts의 CourseInfo와 칸 이름이 같아야 한다.
public record CourseResponse(Long id, String code, String section, String name, String category, String professor,
		String schedule, int credits, int capacity, CourseDetails details) {

	static CourseResponse from(Course course) {
		return new CourseResponse(course.getId(), course.getCode(), course.getSection(), course.getName(),
				course.getCategory(), course.getProfessor(), course.getSchedule(), course.getCredits(),
				course.getCapacity(), course.getDetails());
	}
}
