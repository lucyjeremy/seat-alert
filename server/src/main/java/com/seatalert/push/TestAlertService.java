package com.seatalert.push;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.push.PushSender.Result;

import tools.jackson.databind.json.JsonMapper;

// 알림이 정말 오는지 미리 확인하는 시험 알림. 수강신청 기간이 아니어도 보낸다.
@Service
class TestAlertService {

	private final PushSubscriptionRepository subscriptionRepository;
	private final AlertSwitchRepository alertSwitchRepository;
	private final PushSender pushSender;
	private final JsonMapper jsonMapper;

	TestAlertService(PushSubscriptionRepository subscriptionRepository, AlertSwitchRepository alertSwitchRepository,
			PushSender pushSender, JsonMapper jsonMapper) {
		this.subscriptionRepository = subscriptionRepository;
		this.alertSwitchRepository = alertSwitchRepository;
		this.pushSender = pushSender;
		this.jsonMapper = jsonMapper;
	}

	void send(String token) {
		// 멈춤 스위치는 시험 알림도 막는다.
		if (alertSwitchRepository.get().isStopped()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "지금은 모든 알림을 멈췄어요");
		}
		PushSubscription subscription = subscriptionRepository.findByDeviceToken(token)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "알림이 켜져 있지 않아요"));

		String json = jsonMapper.writeValueAsString(Map.of("title", "시험 알림이에요", "body",
				"자리가 나면 이렇게 알려드려요.", "tag", "test", "url", "/"));
		Result result = pushSender.send(subscription, new PushMessage("test", json));

		if (result == Result.GONE) {
			subscriptionRepository.removeGone(subscription.getId(), subscription.getEndpoint());
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "없어진 알림 주소예요");
		}
		if (result == Result.FAILED) {
			throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "알림을 보내지 못했어요");
		}
	}
}
