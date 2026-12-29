package com.seatalert.admin;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// 관리자 열쇠. 로그인할 때 맞는지 본다.
@Component
class AdminKey {

	private static final Logger log = LoggerFactory.getLogger(AdminKey.class);

	// 짧으면 하나씩 다 넣어보는 방법으로 맞힐 수 있다.
	private static final int MIN_LENGTH = 20;

	private final byte[] key; // 못 쓰는 열쇠면 비어 있다

	AdminKey(@Value("${seat-alert.admin-key}") String key) {
		String stripped = key.strip();
		if (stripped.length() < MIN_LENGTH) {
			log.warn("관리자 열쇠가 없거나 {}자보다 짧아서 관리자 기능을 쓸 수 없어요.", MIN_LENGTH);
			stripped = "";
		}
		this.key = stripped.getBytes(StandardCharsets.UTF_8);
	}

	void check(String given) {
		requireKey();
		// equals는 앞에서부터 비교하다 틀리면 바로 끝나서, 걸린 시간으로 열쇠를 짐작할 수 있다. isEqual은 끝까지 비교한다.
		if (given == null || !MessageDigest.isEqual(key, given.getBytes(StandardCharsets.UTF_8))) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "관리자 열쇠가 맞지 않아요");
		}
	}

	// 로그인 값을 되돌릴 수 없게 바꾼다. 열쇠를 섞어서 바꾸기 때문에, 열쇠를 바꾸면 전에 한 로그인도 모두 풀린다.
	String hash(String token) {
		requireKey();
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(key, "HmacSHA256"));
			return HexFormat.of().formatHex(mac.doFinal(token.getBytes(StandardCharsets.UTF_8)));
		}
		catch (GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}

	// 열쇠를 정하지 않은 서버에서는 아무 열쇠나 통하는 게 아니라 아무도 못 쓴다.
	private void requireKey() {
		if (key.length == 0) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "관리자 열쇠가 정해지지 않았어요");
		}
	}
}
