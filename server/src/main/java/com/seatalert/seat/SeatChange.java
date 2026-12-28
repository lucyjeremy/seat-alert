package com.seatalert.seat;

// 과목 하나의 여석이 바뀐 일
public record SeatChange(Long courseId, String courseName, String section, int before, int after) {

	// 자리가 난 것은 0에서 늘어났을 때뿐이다. 2에서 3이 된 건 알리지 않는다.
	public boolean isOpening() {
		return before == 0 && after > 0;
	}
}
