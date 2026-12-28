package com.seatalert;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling // 정해진 간격마다 도는 일(@Scheduled)을 켠다
public class SeatAlertApplication {

	public static void main(String[] args) {
		SpringApplication.run(SeatAlertApplication.class, args);
	}
}
