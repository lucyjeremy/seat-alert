package com.seatalert.seat;

import java.time.Duration;
import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

// 정해진 간격마다 여석을 확인시킨다. 서버가 여러 대여도 한 번에 한 대만 확인한다.
@Component
class SeatCheckSchedule {

	private final SeatChecker seatChecker;
	private final CheckLockRepository checkLockRepository;
	private final Duration lockTime;

	SeatCheckSchedule(SeatChecker seatChecker, CheckLockRepository checkLockRepository,
			@Value("${seat-alert.check-interval}") Duration checkInterval) {
		this.seatChecker = seatChecker;
		this.checkLockRepository = checkLockRepository;
		// 간격보다 조금 짧게 맡는다. 같으면 다음 차례에 아직 맡고 있다고 나와서 한 번씩 건너뛸 수 있다.
		this.lockTime = checkInterval.multipliedBy(9).dividedBy(10);
	}

	// 앞의 확인이 끝나고 나서 간격만큼 쉰 다음 다시 한다. 실패했을 때도 이만큼 쉬었다 다시 읽는다.
	@Scheduled(initialDelayString = "${seat-alert.check-interval}", fixedDelayString = "${seat-alert.check-interval}")
	void run() {
		Instant now = Instant.now();
		if (checkLockRepository.tryLock(now, now.plus(lockTime)) == 1) {
			seatChecker.check();
		}
		else {
			seatChecker.skip();
		}
	}
}
