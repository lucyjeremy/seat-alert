package com.seatalert.notice;

import java.time.Duration;
import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatalert.cache.SharedCache;

@RestController
class NoticeController {

	static final Limit MAX = Limit.of(30);

	private final NoticeRepository noticeRepository;

	NoticeController(NoticeRepository noticeRepository) {
		this.noticeRepository = noticeRepository;
	}

	// 새 공지부터. 모두에게 같은 답이라 Vercel이 1초 동안 갖고 있는다.
	@GetMapping("/api/notices")
	ResponseEntity<List<NoticeResponse>> list() {
		List<NoticeResponse> notices = noticeRepository.findAllByOrderByIdDesc(MAX).stream()
				.map(NoticeResponse::from)
				.toList();
		return SharedCache.ok(notices, Duration.ZERO, Duration.ofSeconds(1));
	}
}
