package com.seatalert.device;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

// device 표의 한 줄. 로그인한 사람 대신 기기 하나를 뜻한다.
@Entity
public class Device {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private String token; // 쿠키에 담아둔 무작위 번호
	private Integer grade; // 학년 1~4. 아직 고르지 않았으면 null

	protected Device() {
	}

	public Long getId() {
		return id;
	}

	public Integer getGrade() {
		return grade;
	}

	public void changeGrade(int grade) {
		this.grade = grade;
	}
}
