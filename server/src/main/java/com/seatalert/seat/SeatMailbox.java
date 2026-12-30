package com.seatalert.seat;

import java.time.Duration;

// 연결 하나의 우편함. 화면이 느려서 못 보낸 것은 쌓아두지 않고 하나로 합친다.
// 넣는 쪽은 기다리지 않는다. 느린 화면 하나가 여석 확인이나 다른 화면을 막지 않게 한다.
class SeatMailbox {

	private SeatUpdate waiting;
	private boolean ended;

	synchronized void put(SeatUpdate update) {
		waiting = waiting == null ? update : waiting.merge(update);
		notifyAll();
	}

	// 더 보낼 것이 없다는 표시. 아직 못 보낸 것도 버린다.
	synchronized void end() {
		ended = true;
		notifyAll();
	}

	// 보낼 것이 올 때까지 기다린다. 끝났거나 deadline(System.nanoTime)이 지나면 null
	synchronized SeatUpdate take(long deadline) throws InterruptedException {
		while (!ended && waiting == null) {
			long left = Duration.ofNanos(deadline - System.nanoTime()).toMillis();
			if (left <= 0) {
				return null;
			}
			wait(left);
		}
		SeatUpdate update = ended ? null : waiting;
		waiting = null;
		return update;
	}
}
