package com.seatalert.push;

// 기기 하나에 보낼 자리 알림 하나
record SeatAlert(PushSubscription subscription, PushMessage message) {
}
