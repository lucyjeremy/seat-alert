package com.seatalert;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;
import org.springframework.scheduling.annotation.EnableScheduling;

// 뺀 것: 스프링이 임시 계정을 하나 만드는 기능. 우리는 관리자 열쇠로만 로그인한다.
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableScheduling // 정해진 간격마다 도는 일(@Scheduled)을 켠다
public class SeatAlertApplication {

	public static void main(String[] args) {
		SpringApplication.run(SeatAlertApplication.class, args);
	}
}
