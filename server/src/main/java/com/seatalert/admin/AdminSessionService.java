package com.seatalert.admin;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 관리자 로그인을 2주 동안 기억한다.
@Service
class AdminSessionService {

	static final Duration LIFETIME = Duration.ofDays(14);

	private final AdminKey adminKey;
	private final AdminSessionRepository sessionRepository;
	private final SecureRandom random = new SecureRandom();

	AdminSessionService(AdminKey adminKey, AdminSessionRepository sessionRepository) {
		this.adminKey = adminKey;
		this.sessionRepository = sessionRepository;
	}

	// 열쇠가 맞으면 브라우저에 맡길 값(Refresh Token)을 만들어 준다.
	@Transactional
	public String open(String key) {
		adminKey.check(key);
		Instant now = Instant.now();
		sessionRepository.removeExpired(now);

		byte[] bytes = new byte[32];
		random.nextBytes(bytes);
		String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
		sessionRepository.save(new AdminSession(adminKey.hash(token), now.plus(LIFETIME)));
		return token;
	}

	@Transactional(readOnly = true)
	public boolean isOpen(String token) {
		return sessionRepository.existsByTokenHashAndExpiresAtAfter(adminKey.hash(token), Instant.now());
	}

	@Transactional
	public void close(String token) {
		sessionRepository.removeByTokenHash(adminKey.hash(token));
	}
}
