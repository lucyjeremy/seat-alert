package com.seatalert.push;

import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.seatalert.push.PushSender.Result;

import tools.jackson.databind.json.JsonMapper;

// 여석 말고 다른 소식(문의 답변 같은 것)을 기기 하나에 알린다.
@Service
public class DeviceAlerter {

	private static final Logger log = LoggerFactory.getLogger(DeviceAlerter.class);

	private final PushSubscriptionRepository subscriptionRepository;
	private final AlertSwitchRepository alertSwitchRepository;
	private final PushSender pushSender;
	private final JsonMapper jsonMapper;

	DeviceAlerter(PushSubscriptionRepository subscriptionRepository, AlertSwitchRepository alertSwitchRepository,
			PushSender pushSender, JsonMapper jsonMapper) {
		this.subscriptionRepository = subscriptionRepository;
		this.alertSwitchRepository = alertSwitchRepository;
		this.pushSender = pushSender;
		this.jsonMapper = jsonMapper;
	}

	// 보냈으면 true. 알림을 안 켠 기기거나, 모든 알림을 멈췄거나, 못 보냈으면 false
	public boolean send(Long deviceId, String title, String body, String tag, String url) {
		if (alertSwitchRepository.get().isStopped()) {
			return false;
		}
		Optional<PushSubscription> found = subscriptionRepository.findByDeviceId(deviceId);
		if (found.isEmpty()) {
			return false;
		}
		PushSubscription subscription = found.get();
		String json = jsonMapper.writeValueAsString(Map.of("title", title, "body", body, "tag", tag, "url", url));
		Result result = pushSender.send(subscription, new PushMessage(tag, json));
		if (result == Result.GONE) {
			subscriptionRepository.removeGone(subscription.getId(), subscription.getEndpoint());
		}
		return result == Result.SENT;
	}

	// 부른 쪽이 기다리지 않게 뒤에서 보낸다.
	public void sendLater(Long deviceId, String title, String body, String tag, String url) {
		Thread.startVirtualThread(() -> {
			try {
				send(deviceId, title, body, tag, url);
			}
			catch (RuntimeException e) {
				log.error("알림을 뒤에서 보내다 오류가 났어요", e);
			}
		});
	}
}
