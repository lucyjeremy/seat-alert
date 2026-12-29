package com.seatalert.seat;

import java.time.Duration;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatalert.cache.SharedCache;
import com.seatalert.course.CourseRepository;

@RestController
class SeatController {

	private final CourseRepository courseRepository;
	private final SeatChecker seatChecker;

	SeatController(CourseRepository courseRepository, SeatChecker seatChecker) {
		this.courseRepository = courseRepository;
		this.seatChecker = seatChecker;
	}

	// 한 번이라도 여석을 확인한 과목만 보낸다. 화면은 이것만 1분마다 다시 받는다.
	// Vercel이 5초 동안 갖고 있으면서 대신 답해준다. 학생이 몇 명이든 우리 서버에는 5초에 한 번쯤만 온다.
	@GetMapping("/api/seats")
	ResponseEntity<List<SeatResponse>> list() {
		List<SeatResponse> seats = courseRepository.findCheckedSeats().stream()
				.map(seat -> new SeatResponse(seat.id(), seat.seatsLeft(), seat.checkedAt(),
						seatChecker.isUnknown(seat.id())))
				.toList();
		return SharedCache.ok(seats, Duration.ZERO, Duration.ofSeconds(5));
	}
}
