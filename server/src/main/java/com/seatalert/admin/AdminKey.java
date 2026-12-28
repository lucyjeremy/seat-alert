package com.seatalert.admin;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// 관리자 열쇠가 맞는지 본다. 17번에서 관리자 로그인을 만들면 그걸로 바꾼다.
@Component
class AdminKey {

	private final byte[] key;

	AdminKey(@Value("${seat-alert.admin-key}") String key) {
		this.key = key.strip().getBytes(StandardCharsets.UTF_8);
	}

	void check(String given) {
		// 열쇠를 정하지 않은 서버에서는 아무 열쇠나 통하는 게 아니라 아무도 못 쓴다.
		if (key.length == 0) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "관리자 열쇠가 정해지지 않았어요");
		}
		// equals는 앞에서부터 비교하다 틀리면 바로 끝나서, 걸린 시간으로 열쇠를 짐작할 수 있다. isEqual은 끝까지 비교한다.
		if (given == null || !MessageDigest.isEqual(key, given.getBytes(StandardCharsets.UTF_8))) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "관리자 열쇠가 맞지 않아요");
		}
	}
}
