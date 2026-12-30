package com.seatalert.seat;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.seatalert.cache.SharedCache;
import com.seatalert.course.CourseRepository;

@RestController
class SeatController {

	private final CourseRepository courseRepository;
	private final SeatChecker seatChecker;
	private final SeatStream seatStream;

	SeatController(CourseRepository courseRepository, SeatChecker seatChecker, SeatStream seatStream) {
		this.courseRepository = courseRepository;
		this.seatChecker = seatChecker;
		this.seatStream = seatStream;
	}

	// 한 번이라도 여석을 확인한 과목만 보낸다. 바로 받는 연결이 안 되는 화면은 이것을 1초마다 다시 받는다.
	// Vercel이 1초 동안 갖고 있으면서 대신 답해준다. 학생이 몇 명이든 우리 서버에는 1초에 한 번쯤만 온다.
	@GetMapping("/api/seats")
	ResponseEntity<List<SeatResponse>> list() {
		List<SeatResponse> seats = courseRepository.findCheckedSeats().stream()
				.map(seat -> new SeatResponse(seat.id(), seat.seatsLeft(), seat.checkedAt(),
						seatChecker.isUnknown(seat.id()), seatStream.isWatched(seat.id())))
				.toList();
		return SharedCache.ok(seats, Duration.ZERO, Duration.ofSeconds(1));
	}

	// 연결을 열어두고 여석이 바뀔 때마다 보낸다. Vercel을 거치지 않고 화면이 이 서버에 바로 연결한다.
	// 그래서 우리 화면의 주소에서 부르는 것만 허용한다. 쿠키는 받지 않는다.
	// no-transform: 중간에서 압축하지 말라는 뜻. 없으면 Caddy가 연결마다 압축기를 붙잡아 메모리가 바닥난다.
	@GetMapping("/api/seats/stream")
	@CrossOrigin(origins = "${seat-alert.stream.allowed-origin}", methods = RequestMethod.GET)
	ResponseEntity<SseEmitter> stream() throws IOException {
		CacheControl neverKeep = CacheControl.noStore().noTransform();
		return seatStream.connect()
				.map(emitter -> ResponseEntity.ok().cacheControl(neverKeep).body(emitter))
				.orElseGet(() -> ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).cacheControl(neverKeep).build());
	}

	// HEAD(내용 없이 헤더만 묻는 요청)는 받지 않는다. 안 막으면 스프링이 위의 GET으로 넘겨서 30분짜리 연결이 열린다.
	// Caddy는 답이 끝난 줄 알고 그 통로를 다른 학생의 요청에 다시 써서, 그 요청이 멈춘다.
	@RequestMapping(path = "/api/seats/stream", method = RequestMethod.HEAD)
	ResponseEntity<Void> rejectHead() {
		return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).allow(HttpMethod.GET).build();
	}
}
