package com.seatalert.seat;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class SeatCheckScheduleTest {

	private static final CheckResult READ = new CheckResult(List.of(), 0, false);
	private static final CheckResult FAILED = new CheckResult(List.of(), 0, true);

	private final SeatChecker seatChecker = mock(SeatChecker.class);
	private final CheckLockRepository lock = mock(CheckLockRepository.class);

	@BeforeEach
	void setUp() {
		when(lock.tryLock(any(), any())).thenReturn(1);
	}

	@Test
	void 잘_읽히면_쉬지_않고_차례마다_읽는다() {
		when(seatChecker.check()).thenReturn(READ);
		run(new SeatCheckSchedule(seatChecker, lock, Duration.ofSeconds(1)), 3);

		verify(seatChecker, times(3)).check();
	}

	@Test
	void 하나도_못_읽으면_다음_차례는_쉰다() {
		when(seatChecker.check()).thenReturn(FAILED);
		run(new SeatCheckSchedule(seatChecker, lock, Duration.ofSeconds(1)), 3);

		verify(seatChecker, times(1)).check();
		verify(seatChecker, times(2)).skip();
	}

	@Test
	void 못_읽을_때마다_두_배씩_더_쉬고_읽히면_다시_자주_읽는다() throws Exception {
		when(seatChecker.check()).thenReturn(FAILED, FAILED, READ);
		SeatCheckSchedule schedule = new SeatCheckSchedule(seatChecker, lock, Duration.ofMillis(100));

		schedule.run(); // 실패. 0.2초 쉰다
		Thread.sleep(250);
		schedule.run(); // 또 실패. 0.4초 쉰다
		Thread.sleep(250);
		schedule.run();
		verify(seatChecker, times(2)).check();

		Thread.sleep(200);
		run(schedule, 2); // 읽혔으니 바로 다음 차례에도 읽는다
		verify(seatChecker, times(4)).check();
	}

	@Test
	void 다른_서버가_맡고_있으면_읽지_않는다() {
		when(lock.tryLock(any(), any())).thenReturn(0);
		run(new SeatCheckSchedule(seatChecker, lock, Duration.ofSeconds(1)), 2);

		verify(seatChecker, times(0)).check();
		verify(seatChecker, times(2)).skip();
	}

	private static void run(SeatCheckSchedule schedule, int times) {
		for (int i = 0; i < times; i++) {
			schedule.run();
		}
	}
}
