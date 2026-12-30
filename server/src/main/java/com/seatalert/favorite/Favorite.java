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
	private boolean waiting; // 신청 기간이 아닐 때 자리가 나서, 신청할 수 있게 되면 알려줘야 하는지

	protected Favorite() {
	}

	public Long getId() {
		return id;
	}
}
