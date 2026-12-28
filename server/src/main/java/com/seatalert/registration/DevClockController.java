package com.seatalert.registration;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// 개발용 시계를 바꾸는 주소. 배포한 서버에는 없다.
@RestController
@RequestMapping("/api/dev/clock")
@ConditionalOnProperty("seat-alert.dev-tools")
class DevClockController {

	record DevClockState(LocalDateTime pretendNow, List<Choice> choices) {
	}

	// 고를 수 있는 날. 기간이 시작하고 한 시간 뒤로 잡는다.
	record Choice(String name, int minGrade, int maxGrade, LocalDateTime now) {
	}

	private final DevClock devClock;
	private final RegistrationPeriodRepository periodRepository;

	DevClockController(DevClock devClock, RegistrationPeriodRepository periodRepository) {
		this.devClock = devClock;
		this.periodRepository = periodRepository;
	}

	@GetMapping
	DevClockState get() {
		List<Choice> choices = periodRepository.findAll(Sort.by("startsAt")).stream()
				.map(period -> new Choice(period.getName(), period.getMinGrade(), period.getMaxGrade(),
						period.getStartsAt().plusHours(1)))
				.toList();
		return new DevClockState(devClock.getPretendNow(), choices);
	}

	@PutMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void pretend(@RequestParam LocalDateTime now) {
		devClock.pretend(now);
	}

	@DeleteMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void useRealTime() {
		devClock.pretend(null);
	}
}
