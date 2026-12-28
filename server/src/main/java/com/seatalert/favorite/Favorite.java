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

	protected Favorite() {
	}
}
