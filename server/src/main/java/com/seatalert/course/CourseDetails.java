package com.seatalert.course;

import jakarta.persistence.Embeddable;

// 학교 조회 화면에 있는 나머지 칸. 학교 화면에 적힌 글자 그대로이고, 안 적혀 있으면 빈 글자다.
// web/src/types/course.ts의 CourseDetails와 칸 이름이 같아야 한다.
@Embeddable
public record CourseDetails(
		String classType, // 강의형태
		String area, // 교양의 분야나 영역. 학교 화면에서는 열이 아니라 검색 칸에 있다
		String level, // 이수단계
		double theoryHours, // 이론
		double practiceHours, // 실습
		String teachingMethod, // 교수법
		String language, // 언어
		String careerLink, // 진로/산학연계
		String eligibility, // 수강자격
		String remarks, // 수강유의사항
		String department, // 주관학과
		String passFail, // P/F
		String exchangeBlocked, // 학점교류생수강불가
		String difficulty, // 과목 난이도
		String specialArea1, // 특성화영역
		String specialArea2,
		String specialArea3) {

	static final CourseDetails EMPTY = new CourseDetails("", "", "", 0, 0, "", "", "", "", "", "", "", "", "", "", "",
			"");
}
