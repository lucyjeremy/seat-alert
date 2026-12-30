package com.seatalert.seat;

import java.time.Instant;

// 화면에 보내는 여석 하나. web/src/api/seats.ts와 칸 이름이 같아야 한다.
// unknown은 여석을 계속 못 읽고 있어서 seatsLeft를 믿을 수 없다는 뜻이다.
// watched는 지금 서버가 확인하고 있는 과목이라는 뜻이다. 찜한 사람이 없어지면 false가 된다.
record SeatResponse(Long courseId, int seatsLeft, Instant checkedAt, boolean unknown, boolean watched) {

	// 화면에 보이는 것이 그대로인지. 확인한 시각만 다른 것은 바뀐 것으로 보지 않는다.
	boolean looksSame(SeatResponse other) {
		return other != null && seatsLeft == other.seatsLeft && unknown == other.unknown && watched == other.watched;
	}
}
