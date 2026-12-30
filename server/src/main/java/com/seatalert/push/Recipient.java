package com.seatalert.push;

// 과목 하나를 찜한 기기 하나. grade는 아직 고르지 않았으면, subscription은 알림을 안 켰으면 null이다.
record Recipient(Long favoriteId, Long courseId, String courseName, String section, Integer grade,
		PushSubscription subscription) {
}
