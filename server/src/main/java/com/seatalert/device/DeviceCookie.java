package com.seatalert.device;

import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.web.util.WebUtils;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// 기기 번호를 쿠키(브라우저가 보관했다가 요청마다 같이 보내주는 작은 메모)에서 읽는다.
@Component
public class DeviceCookie {

	static final String NAME = "device";

	// 쿠키가 없거나 이상하면 새 번호를 만들어서 브라우저에 보관시킨다.
	public String readOrCreate(HttpServletRequest request, HttpServletResponse response) {
		return read(request).orElseGet(() -> {
			String token = UUID.randomUUID().toString();
			write(token, Duration.ofDays(365), request, response);
			return token;
		});
	}

	Optional<String> read(HttpServletRequest request) {
		Cookie cookie = WebUtils.getCookie(request, NAME);
		if (cookie == null) {
			return Optional.empty();
		}
		try {
			return Optional.of(UUID.fromString(cookie.getValue()).toString());
		}
		catch (IllegalArgumentException e) {
			return Optional.empty(); // 번호 모양이 아니면 없는 것으로 본다
		}
	}

	void remove(HttpServletRequest request, HttpServletResponse response) {
		write("", Duration.ZERO, request, response);
	}

	private static void write(String token, Duration maxAge, HttpServletRequest request,
			HttpServletResponse response) {
		ResponseCookie newCookie = ResponseCookie.from(NAME, token)
				.path("/api")
				.maxAge(maxAge)
				.httpOnly(true) // 화면 코드에서는 읽지 못하게
				.secure(request.isSecure()) // https로 들어왔으면 https로만 보내게
				.sameSite("Lax") // 다른 사이트가 몰래 찜을 바꾸지 못하게
				.build();
		response.addHeader(HttpHeaders.SET_COOKIE, newCookie.toString());
	}
}
