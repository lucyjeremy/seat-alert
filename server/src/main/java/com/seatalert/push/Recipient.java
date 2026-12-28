package com.seatalert.push;

// 알림을 받을 수 있는 기기. grade는 아직 고르지 않았으면 null이다.
record Recipient(PushSubscription subscription, Integer grade) {
}
