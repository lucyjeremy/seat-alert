package com.seatalert.seat;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.Test;

class SeatMailboxTest {

	private static final Instant NOON = Instant.parse("2026-12-30T03:00:00Z");

	private final SeatMailbox mailbox = new SeatMailbox();

	private static SeatResponse seat(long courseId, int seatsLeft) {
		return new SeatResponse(courseId, seatsLeft, NOON, false, true);
	}

	private static SeatUpdate changes(int second, SeatResponse seat) {
		return SeatUpdate.changes(NOON.plusSeconds(second), Map.of(seat.courseId(), seat));
	}

	private SeatUpdate take(Duration atMost) throws InterruptedException {
		return mailbox.take(System.nanoTime() + atMost.toNanos());
	}

	// 하나라도 빠뜨리면 그 화면은 과목이 다시 바뀔 때까지 틀린 여석을 방금 확인한 것처럼 보여준다.
	@Test
	void 밀린_변화는_과목마다_마지막_것만_남기고_하나도_빠뜨리지_않는다() throws Exception {
		mailbox.put(changes(1, seat(1, 1)));
		mailbox.put(changes(2, seat(2, 5)));
		mailbox.put(changes(3, seat(1, 3)));
		mailbox.put(SeatUpdate.ping(NOON.plusSeconds(20)));

		SeatUpdate update = take(Duration.ofSeconds(1));
		assertThat(update.name()).isEqualTo("changes");
		assertThat(update.checkedAt()).isEqualTo(NOON.plusSeconds(20));
		assertThat(update.seats()).containsOnly(Map.entry(1L, seat(1, 3)), Map.entry(2L, seat(2, 5)));

		assertThat(take(Duration.ofMillis(20))).isNull(); // 한 번 꺼낸 것은 또 주지 않는다
	}

	@Test
	void 신호_뒤에_온_변화도_보낸다() throws Exception {
		mailbox.put(SeatUpdate.ping(NOON));
		mailbox.put(changes(1, seat(1, 0)));
		assertThat(take(Duration.ofSeconds(1)).seats()).containsOnlyKeys(1L);
	}

	@Test
	void 끝났으면_남은_것을_보내지_않는다() throws Exception {
		mailbox.put(changes(1, seat(1, 1)));
		mailbox.end();
		assertThat(take(Duration.ofSeconds(1))).isNull();
	}
}
