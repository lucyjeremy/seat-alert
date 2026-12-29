package com.seatalert.admin;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

// admin_session 표의 한 줄. 관리자가 로그인한 브라우저 하나를 뜻한다.
@Entity
class AdminSession {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private String tokenHash;
	private Instant expiresAt;

	protected AdminSession() {
	}

	AdminSession(String tokenHash, Instant expiresAt) {
		this.tokenHash = tokenHash;
		this.expiresAt = expiresAt;
	}
}
