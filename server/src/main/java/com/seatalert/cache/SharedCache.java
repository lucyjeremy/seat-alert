package com.seatalert.cache;

import java.time.Duration;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;

// 누가 불러도 똑같은 답을 Vercel이 잠깐 갖고 있으면서 대신 해주게 한다. 학생이 몰려도 우리 서버까지는 조금만 온다.
// 이걸 쓰지 않은 답은 Spring Security가 아무도 갖고 있지 말라고(no-store) 적어서 내보낸다.
public final class SharedCache {

	private SharedCache() {
	}

	// browser: 브라우저가 다시 묻지 않고 쓰는 시간. vercel: Vercel이 갖고 있는 시간
	public static <T> ResponseEntity<T> ok(T body, Duration browser, Duration vercel) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.maxAge(browser).cachePublic())
				.header("CDN-Cache-Control", "max-age=" + vercel.toSeconds())
				.body(body);
	}
}
