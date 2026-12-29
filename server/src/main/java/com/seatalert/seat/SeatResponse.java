package com.seatalert.seat;

import java.time.Instant;

// 화면에 보내는 여석 하나. web/src/api/seats.ts와 칸 이름이 같아야 한다.
// unknown은 여석을 계속 못 읽고 있어서 seatsLeft를 믿을 수 없다는 뜻이다.
record SeatResponse(Long courseId, int seatsLeft, Instant checkedAt, boolean unknown) {
}
