package com.seatalert.registration;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

// '지금이 8월 18일인 척'할 수 있는 개발용 시계
class DevClock extends Clock {

	private final ZoneId zone;
	private volatile LocalDateTime pretendNow; // null이면 진짜 시각

	DevClock(ZoneId zone) {
		this.zone = zone;
	}

	void pretend(LocalDateTime now) {
		this.pretendNow = now;
	}

	LocalDateTime getPretendNow() {
		return pretendNow;
	}

	@Override
	public Instant instant() {
		LocalDateTime now = pretendNow;
		return now == null ? Instant.now() : now.atZone(zone).toInstant();
	}

	@Override
	public ZoneId getZone() {
		return zone;
	}

	@Override
	public Clock withZone(ZoneId newZone) {
		DevClock clock = new DevClock(newZone);
		clock.pretend(pretendNow);
		return clock;
	}
}
