package com.seatalert.seat;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

// 자리 기록 그래프를 개발할 때 쓰는 가짜 기록을 지어낸다.
final class FakeSeatHistory {

	private static final Duration PERIOD = Duration.ofDays(7);

	private FakeSeatHistory() {
	}

	// 지금 여석(seatsNow)에서 시작해 일주일 전까지 거꾸로 지어낸다. 그래야 마지막 기록이 지금 여석과 맞는다.
	static List<SeatHistory> create(Long courseId, int seatsNow, Instant now, long seed) {
		Random random = new Random(seed);
		List<SeatHistory> histories = new ArrayList<>();
		Instant time = now.minus(Duration.ofMinutes(random.nextInt(5, 60)));
		int after = seatsNow;

		while (time.isAfter(now.minus(PERIOD))) {
			// 인기 과목처럼 꽉 차 있는 때가 많고, 자리가 나도 금방 찬다.
			int before = after > 0 && random.nextInt(3) > 0 ? 0 : random.nextInt(1, 5);
			if (before == after) {
				before++;
			}
			histories.addFirst(new SeatHistory(courseId, before, after, time));
			int minutes = before == 0 ? random.nextInt(60, 720) : random.nextInt(2, 90);
			time = time.minus(Duration.ofMinutes(minutes));
			after = before;
		}
		return histories;
	}
}
