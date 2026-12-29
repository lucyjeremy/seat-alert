package com.seatalert.stats;

import java.time.LocalDate;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

// daily_stat 표의 한 줄. 하루 동안 여석을 확인하고 알림을 보낸 횟수를 뜻한다.
@Entity
public class DailyStat {

	@Id
	private LocalDate statDate;

	private int checks;
	private int failedChecks;
	private int alertsSent;
	private int alertsFailed;

	protected DailyStat() {
	}

	// 아무 일도 없던 날
	public DailyStat(LocalDate statDate) {
		this.statDate = statDate;
	}

	public LocalDate getStatDate() {
		return statDate;
	}

	public int getChecks() {
		return checks;
	}

	public int getFailedChecks() {
		return failedChecks;
	}

	public int getAlertsSent() {
		return alertsSent;
	}

	public int getAlertsFailed() {
		return alertsFailed;
	}
}
