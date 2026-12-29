package com.seatalert.seat;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

// check_lock 표의 하나뿐인 줄. 여석 확인을 맡은 서버가 언제까지 맡았는지 적는다.
@Entity
class CheckLock {

	@Id
	private Integer id;

	private Instant lockedUntil;

	protected CheckLock() {
	}
}
