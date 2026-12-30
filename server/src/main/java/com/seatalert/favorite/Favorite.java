package com.seatalert.favorite;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

// favorite 표의 한 줄. 기기 하나가 분반 하나를 찜했다는 뜻이다.
@Entity
public class Favorite {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private Long deviceId;
	private Long courseId;
	private boolean waiting; // 자리가 났는데 아직 신청할 수 없어서, 신청할 수 있는 날이 되면 알려줘야 하는지
	private boolean alerted; // waiting일 때만 본다. 조건이 있는 날에 이미 알려서, 누구나 신청할 수 있는 날만 기다리는지

	protected Favorite() {
	}

	public Long getId() {
		return id;
	}
}
