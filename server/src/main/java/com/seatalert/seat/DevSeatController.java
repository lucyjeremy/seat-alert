package com.seatalert.seat;

import java.time.Instant;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;

// 개발용 버튼이 부르는 주소. 내 컴퓨터에서 bootRun으로 켰을 때만 생기고, 배포한 서버에는 없다.
@RestController
@RequestMapping("/api/dev/seats")
@ConditionalOnProperty("seat-alert.dev-tools")
class DevSeatController {

	record DevSeats(boolean failing, Map<Long, Integer> seats) {
	}

	private final CourseRepository courseRepository;
	private final FakeSeatSource fakeSeatSource;
	private final SeatChecker seatChecker;
	private final SeatHistoryRepository seatHistoryRepository;

	DevSeatController(CourseRepository courseRepository, FakeSeatSource fakeSeatSource, SeatChecker seatChecker,
			SeatHistoryRepository seatHistoryRepository) {
		this.courseRepository = courseRepository;
		this.fakeSeatSource = fakeSeatSource;
		this.seatChecker = seatChecker;
		this.seatHistoryRepository = seatHistoryRepository;
	}

	@GetMapping
	DevSeats list() {
		Map<Long, Integer> seats = courseRepository.findAll().stream()
				.collect(Collectors.toMap(Course::getId, fakeSeatSource::currentSeats));
		return new DevSeats(fakeSeatSource.isFailing(), seats);
	}

	@PutMapping("/{courseId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void change(@PathVariable Long courseId, @RequestParam int seatsLeft) {
		if (seatsLeft < 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "여석은 0보다 작을 수 없어요");
		}
		fakeSeatSource.changeSeats(courseId, seatsLeft);
	}

	@PutMapping("/failing")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void setFailing(@RequestParam boolean value) {
		fakeSeatSource.setFailing(value);
	}

	// 이 과목의 기록을 일주일 치 가짜 기록으로 바꾼다.
	@PostMapping("/{courseId}/fake-history")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	void createFakeHistory(@PathVariable Long courseId) {
		Course course = courseRepository.findById(courseId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "없는 과목이에요"));
		seatHistoryRepository.deleteByCourseId(courseId);
		seatHistoryRepository
				.saveAll(FakeSeatHistory.create(courseId, course.getSeatsLeft(), Instant.now(), courseId));
	}

	// 다음 차례를 기다리지 않고 바로 확인한다.
	@PostMapping("/check")
	CheckResult check() {
		return seatChecker.check();
	}
}
