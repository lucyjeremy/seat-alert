package com.seatalert.notice;

import java.time.Instant;

// 화면의 web/src/api/notices.ts와 칸 이름이 같아야 한다.
record NoticeResponse(Long id, String title, String content, Instant createdAt, Instant updatedAt) {

	static NoticeResponse from(Notice notice) {
		return new NoticeResponse(notice.getId(), notice.getTitle(), notice.getContent(), notice.getCreatedAt(),
				notice.getUpdatedAt());
	}
}
