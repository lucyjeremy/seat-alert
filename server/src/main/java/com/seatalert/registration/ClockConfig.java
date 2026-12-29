package com.seatalert.registration;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// 서버가 어느 나라에 있어도 수강신청 날짜는 한국 시각으로 따진다.
@Configuration
public class ClockConfig {

	public static final ZoneId KOREA = ZoneId.of("Asia/Seoul");

	@Bean
	@ConditionalOnProperty(name = "seat-alert.dev-tools", havingValue = "false", matchIfMissing = true)
	Clock clock() {
		return Clock.system(KOREA);
	}

	// 개발할 때만 쓰는, 날짜를 바꿀 수 있는 시계
	@Bean
	@ConditionalOnProperty("seat-alert.dev-tools")
	DevClock devClock() {
		return new DevClock(KOREA);
	}
}
