package com.seatalert.push;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

// alert_switch 표의 하나뿐인 줄. stopped가 true면 아무에게도 알림을 보내지 않는다.
@Entity
public class AlertSwitch {

	static final int ID = 1;

	@Id
	private Integer id;

	private boolean stopped;
	private Instant changedAt;

	protected AlertSwitch() {
	}

	public boolean isStopped() {
		return stopped;
	}

	public Instant getChangedAt() {
		return changedAt;
	}

	// 이미 그 상태면 시각을 그대로 둔다. 그래야 언제부터 멈췄는지 알 수 있다.
	public void change(boolean stopped, Instant now) {
		if (this.stopped != stopped) {
			this.stopped = stopped;
			this.changedAt = now;
		}
	}
}
