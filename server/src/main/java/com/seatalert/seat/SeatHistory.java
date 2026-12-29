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
