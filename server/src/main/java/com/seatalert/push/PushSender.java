package com.seatalert.push;

// 알림 하나를 기기 하나에 보낸다. 테스트에서는 진짜로 보내지 않는 것으로 바꿔 끼운다.
interface PushSender {

	enum Result {
		SENT, // 보냄
		GONE, // 없어진 주소. 다시 보내도 소용없으니 지워야 한다
		FAILED // 이번에만 실패했을 수 있음
	}

	Result send(PushSubscription subscription, PushMessage message);
}
