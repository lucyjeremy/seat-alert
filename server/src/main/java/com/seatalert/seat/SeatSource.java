package com.seatalert.seat;

import java.util.List;
import java.util.Map;

import com.seatalert.course.Course;

// 지금 여석을 읽어오는 곳. 학교 허락을 받으면 학교용을 하나 더 만들어 갈아 끼운다.
public interface SeatSource {

	// 과목 id별 여석을 돌려준다.
	// 못 읽은 과목은 결과에서 빼고, 아예 못 읽었으면 예외를 던진다.
	// 못 읽었다고 0을 넣으면 안 된다. 다음에 제대로 읽었을 때 자리가 난 것처럼 보여 가짜 알림이 나간다.
	Map<Long, Integer> read(List<Course> courses);
}
