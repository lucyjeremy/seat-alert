package com.seatalert.seat;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

// 자리 기록 그래프에 쓰는 주소
@RestController
class SeatHistoryController {

	private static final Duration PERIOD = Duration.ofDays(7);
	// 1분마다 바뀌는 과목이면 일주일에 만 개까지 쌓인다. 폰이 버겁지 않게 최근 것만 보낸다.
	private static final Limit MAX_RECORDS = Limit.of(2000);

	// 화면의 web/src/api/seatHistory.ts와 칸 이름이 같아야 한다.
	record SeatRecord(Instant changedAt, int before, int after) {
	}

	private final SeatHistoryRepository seatHistoryRepository;

	SeatHistoryController(SeatHistoryRepository seatHistoryRepository) {
		this.seatHistoryRepository = seatHistoryRepository;
	}

	// 최근 일주일 동안 여석이 바뀐 기록을 옛날 것부터 보내준다.
	@GetMapping("/api/courses/{courseId}/seat-history")
	List<SeatRecord> list(@PathVariable Long courseId) {
		return seatHistoryRepository
				.findByCourseIdAndChangedAtAfterOrderByChangedAtDescIdDesc(courseId, Instant.now().minus(PERIOD),
						MAX_RECORDS)
				.reversed().stream()
				.map(history -> new SeatRecord(history.getChangedAt(), history.getSeatsBefore(),
						history.getSeatsAfter()))
				.toList();
	}
}
