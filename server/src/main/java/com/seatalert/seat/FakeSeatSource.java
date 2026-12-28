package com.seatalert.seat;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

import com.seatalert.course.Course;

// 가짜 여석. 개발용 버튼으로 바꾼 숫자를 학교에서 읽은 것처럼 돌려준다. 바꾼 적이 없으면 지금 숫자 그대로다.
@Component
public class FakeSeatSource implements SeatSource {

	private final Map<Long, Integer> changedSeats = new ConcurrentHashMap<>();
	private volatile boolean failing;

	@Override
	public Map<Long, Integer> read(List<Course> courses) {
		if (failing) {
			throw new IllegalStateException("개발용 버튼으로 일부러 실패시켰어요");
		}
		Map<Long, Integer> seats = new HashMap<>();
		for (Course course : courses) {
			seats.put(course.getId(), currentSeats(course));
		}
		return seats;
	}

	int currentSeats(Course course) {
		return changedSeats.getOrDefault(course.getId(), course.getSeatsLeft());
	}

	void changeSeats(Long courseId, int seatsLeft) {
		changedSeats.put(courseId, seatsLeft);
	}

	boolean isFailing() {
		return failing;
	}

	void setFailing(boolean failing) {
		this.failing = failing;
	}

	void reset() {
		changedSeats.clear();
		failing = false;
	}
}
