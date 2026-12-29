package com.seatalert.admin;

import java.time.Duration;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// 관리자 로그인. 두 가지를 준다.
// - 출입증(Access Token): 관리자 기능을 쓸 때마다 보여준다. 10분이면 끝난다.
// - 쿠키(Refresh Token): 출입증을 새로 받을 때만 쓴다. 2주 동안 가고, 화면 코드에서는 읽지 못한다.
@RestController
@RequestMapping("/api/admin/session")
class AdminSessionController {

	static final String COOKIE = "admin_refresh";

	private static final Logger log = LoggerFactory.getLogger(AdminSessionController.class);

	record LoginRequest(String key) {
	}

	record AccessToken(String accessToken) {
	}

	private final AdminSessionService sessionService;
	private final AccessTokens accessTokens;

	AdminSessionController(AdminSessionService sessionService, AccessTokens accessTokens) {
		this.sessionService = sessionService;
		this.accessTokens = accessTokens;
	}

	@PostMapping
	AccessToken login(@RequestBody LoginRequest body, HttpServletRequest request, HttpServletResponse response) {
		String token = sessionService.open(body.key());
		saveCookie(token, AdminSessionService.LIFETIME, request, response);
		log.warn("관리자가 로그인했어요");
		return createAccessToken();
	}

	@PostMapping("/refresh")
	AccessToken refresh(@CookieValue(name = COOKIE, required = false) String token) {
		if (token == null || !sessionService.isOpen(token)) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요해요");
		}
		return createAccessToken();
	}

	@DeleteMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void logout(@CookieValue(name = COOKIE, required = false) String token, HttpServletRequest request,
			HttpServletResponse response) {
		if (token != null) {
			sessionService.close(token);
		}
		saveCookie("", Duration.ZERO, request, response);
	}

	private AccessToken createAccessToken() {
		return new AccessToken(accessTokens.create(Instant.now()));
	}

	private static void saveCookie(String token, Duration maxAge, HttpServletRequest request,
			HttpServletResponse response) {
		ResponseCookie cookie = ResponseCookie.from(COOKIE, token)
				.path("/api/admin/session") // 로그인 주소에만 보내게
				.maxAge(maxAge)
				.httpOnly(true) // 화면 코드에서는 읽지 못하게
				.secure(request.isSecure()) // https로 들어왔으면 https로만 보내게
				.sameSite("Strict") // 다른 사이트에서 온 요청에는 절대 안 실리게
				.build();
		response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
	}
}
