package com.seatalert.push;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.device.DeviceRepository;
import com.seatalert.push.PushSender.Result;

import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@Transactional
class DeviceAlerterTest {

	private static final String ADDRESS = "https://fcm.googleapis.com/mine";

	@Autowired
	private DeviceRepository deviceRepository;

	@Autowired
	private PushSubscriptionRepository subscriptionRepository;

	@Autowired
	private AlertSwitchRepository alertSwitchRepository;

	@Autowired
	private JsonMapper jsonMapper;

	private final List<String> sent = new ArrayList<>();
	private Result answer = Result.SENT;
	private DeviceAlerter alerter;
	private Long myDevice;

	@BeforeEach
	void setUp() {
		alerter = new DeviceAlerter(subscriptionRepository, alertSwitchRepository, (subscription, message) -> {
			sent.add(subscription.getEndpoint() + " " + message.json());
			return answer;
		}, jsonMapper);
		myDevice = deviceRepository.getOrCreateId(UUID.randomUUID().toString());
		subscriptionRepository.addOrReplace(myDevice, ADDRESS, "key", "auth");
	}

	@Test
	void 그_기기에만_보내고_결과를_알려준다() {
		assertThat(send(myDevice)).isTrue();
		assertThat(sent).singleElement().asString().startsWith(ADDRESS).contains("제목", "내용", "/inquiries");

		Long noAlerts = deviceRepository.getOrCreateId(UUID.randomUUID().toString());
		assertThat(send(noAlerts)).isFalse();
		assertThat(sent).hasSize(1);
	}

	@Test
	void 모든_알림을_멈췄으면_보내지_않는다() {
		alertSwitchRepository.get().change(true, Instant.now());

		assertThat(send(myDevice)).isFalse();
		assertThat(sent).isEmpty();
	}

	@Test
	void 없어진_주소는_지운다() {
		answer = Result.GONE;

		assertThat(send(myDevice)).isFalse();
		assertThat(subscriptionRepository.findByDeviceId(myDevice)).isEmpty();
	}

	private boolean send(Long deviceId) {
		return alerter.send(deviceId, "제목", "내용", "tag", "/inquiries");
	}
}
