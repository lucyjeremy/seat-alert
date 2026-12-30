package com.seatalert.seat;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

// seat_history 표의 한 줄. 여석이 언제 몇에서 몇으로 바뀌었는지 남긴다.
@Entity
public class SeatHistory {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private Long courseId;
	private int seatsBefore;
	private int seatsAfter;
	private Instant changedAt;

	protected SeatHistory() {
	}

	SeatHistory(Long courseId, int seatsBefore, int seatsAfter, Instant changedAt) {
		this.courseId = courseId;
		this.seatsBefore = seatsBefore;
		this.seatsAfter = seatsAfter;
		this.changedAt = changedAt;
	}

	// 확인을 쉬다가 다시 시작했을 때의 기록. 쉬는 동안 언제 바뀌었는지 몰라서 앞뒤를 같은 숫자로 적는다.
	// 화면(web/src/lib/seatHistory.ts)은 앞뒤가 같으면 '자리가 난 때'로 세지 않는다.
	static SeatHistory restarted(Long courseId, int seats, Instant now) {
		return new SeatHistory(courseId, seats, seats, now);
	}

	public int getSeatsBefore() {
		return seatsBefore;
	}

	public int getSeatsAfter() {
		return seatsAfter;
	}

	public Instant getChangedAt() {
		return changedAt;
	}
}
