package com.seatalert.registration;

import java.time.LocalDateTime;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

// registration_period 표의 한 줄. 수강신청 기간 하나를 뜻하고, 시각은 모두 한국 시각이다.
@Entity
public class RegistrationPeriod {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private String semester;
	private String name;
	private LocalDateTime startsAt;
	private LocalDateTime endsAt;
	private int minGrade;
	private int maxGrade;
	private boolean alerts;
	private String note; // 신청 조건. 알림을 보내는 기간이면, 누구나 신청할 수 있을 때는 꼭 비워 둔다.

	protected RegistrationPeriod() {
	}

	// 지금 이 학년에게 알림을 보내도 되는 기간인가?
	public boolean sendsAlertTo(Integer grade, LocalDateTime now) {
		return alerts && isOpen(now) && includes(grade);
	}

	public boolean isOpen(LocalDateTime now) {
		return !now.isBefore(startsAt) && now.isBefore(endsAt);
	}

	// 학년을 아직 고르지 않았으면(null) 모든 학년이 신청하는 기간만 해당한다.
	public boolean includes(Integer grade) {
		if (grade == null) {
			return minGrade == 1 && maxGrade == 4;
		}
		return minGrade <= grade && grade <= maxGrade;
	}

	public String getName() {
		return name;
	}

	public LocalDateTime getStartsAt() {
		return startsAt;
	}

	public LocalDateTime getEndsAt() {
		return endsAt;
	}

	public int getMinGrade() {
		return minGrade;
	}

	public int getMaxGrade() {
		return maxGrade;
	}

	// 조건에 맞는 사람만 신청할 수 있는 기간인가?
	public boolean hasCondition() {
		return note != null;
	}

	public boolean isAlerts() {
		return alerts;
	}

	public String getNote() {
		return note;
	}
}
