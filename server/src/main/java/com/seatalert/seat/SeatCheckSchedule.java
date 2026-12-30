package com.seatalert.seat;

import java.time.Duration;
import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

// 정해진 간격마다 여석을 확인시킨다. 서버가 여러 대여도 한 번에 한 대만 확인한다.
@Component
class SeatCheckSchedule {

	// 계속 못 읽을 때 가장 오래 쉬는 시간
	private static final Duration MAX_REST = Duration.ofMinutes(1);

	private final SeatChecker seatChecker;
	private final CheckLockRepository checkLockRepository;
	private final Duration checkInterval;
	private final Duration lockTime;

	private Duration rest = Duration.ZERO;
	private Instant restUntil = Instant.MIN;

	SeatCheckSchedule(SeatChecker seatChecker, CheckLockRepository checkLockRepository,
			@Value("${seat-alert.check-interval}") Duration checkInterval) {
		this.seatChecker = seatChecker;
		this.checkLockRepository = checkLockRepository;
		this.checkInterval = checkInterval;
		// 간격보다 조금 짧게 맡는다. 같으면 다음 차례에 아직 맡고 있다고 나와서 한 번씩 건너뛸 수 있다.
		this.lockTime = checkInterval.multipliedBy(9).dividedBy(10);
	}

	// 앞의 확인이 끝나고 나서 간격만큼 쉰 다음 다시 한다.
	@Scheduled(initialDelayString = "${seat-alert.check-interval}", fixedDelayString = "${seat-alert.check-interval}")
	void run() {
		Instant now = Instant.now();
		if (now.isBefore(restUntil) || checkLockRepository.tryLock(now, now.plus(lockTime)) == 0) {
			seatChecker.skip();
			return;
		}
		rest = seatChecker.check().readFailed() ? nextRest() : Duration.ZERO;
		restUntil = now.plus(rest);
	}

	// 못 읽을 때마다 두 배씩 오래 쉰다. 아픈 서버를 1초마다 계속 두드리지 않게 한다.
	private Duration nextRest() {
		Duration longer = rest.isZero() ? checkInterval.multipliedBy(2) : rest.multipliedBy(2);
		return longer.compareTo(MAX_REST) < 0 ? longer : MAX_REST;
	}
}
