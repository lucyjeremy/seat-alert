package com.seatalert.push;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import com.seatalert.push.PushSender.Result;
import com.seatalert.registration.RegistrationPeriod;
import com.seatalert.registration.RegistrationPeriodRepository;
import com.seatalert.seat.SeatChange;

import tools.jackson.databind.json.JsonMapper;

// 자리가 난 과목을 찜한 기기 중에서, 지금 신청할 수 있는 학년에게만 알림을 보낸다.
@Component
public class SeatAlerter {

	private static final Logger log = LoggerFactory.getLogger(SeatAlerter.class);
	private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

	private record Outgoing(PushSubscription subscription, PushMessage message) {
	}

	private record Delivery(PushSubscription subscription, Future<Result> result) {
	}

	private final PushSubscriptionRepository subscriptionRepository;
	private final RegistrationPeriodRepository periodRepository;
	private final AlertSwitchRepository alertSwitchRepository;
	private final PushSender pushSender;
	private final JsonMapper jsonMapper;
	private final Clock clock;

	SeatAlerter(PushSubscriptionRepository subscriptionRepository, RegistrationPeriodRepository periodRepository,
			AlertSwitchRepository alertSwitchRepository, PushSender pushSender, JsonMapper jsonMapper, Clock clock) {
		this.subscriptionRepository = subscriptionRepository;
		this.periodRepository = periodRepository;
		this.alertSwitchRepository = alertSwitchRepository;
		this.pushSender = pushSender;
		this.jsonMapper = jsonMapper;
		this.clock = clock;
	}

	// openings에는 0에서 늘어난 과목만 들어온다.
	// DB를 못 읽으면 하나도 보내지 않고 예외를 던진다. 부른 쪽이 통째로 다시 부탁해도 두 번 가는 사람이 없다.
	public AlertResult alert(List<SeatChange> openings) {
		if (openings.isEmpty()) {
			return AlertResult.NONE;
		}
		// 멈춘 동안 난 자리는 다시 켜도 나중에 몰아서 보내지 않는다.
		if (alertSwitchRepository.get().isStopped()) {
			log.warn("알림이 멈춰 있어서 자리 난 과목 {}개를 알리지 않았어요", openings.size());
			return AlertResult.NONE;
		}
		LocalDateTime now = LocalDateTime.now(clock);
		List<RegistrationPeriod> periods = periodRepository.findByEndsAtAfterOrderByStartsAt(now);
		List<Outgoing> outgoings = new ArrayList<>();
		int notTheirDay = 0;
		for (SeatChange opening : openings) {
			for (Recipient recipient : subscriptionRepository.findRecipients(opening.courseId())) {
				Optional<RegistrationPeriod> period = periods.stream()
						.filter(p -> p.sendsAlertTo(recipient.grade(), now))
						.findFirst();
				if (period.isEmpty()) {
					notTheirDay++;
					continue;
				}
				outgoings.add(new Outgoing(recipient.subscription(), createMessage(opening, period.get(), now)));
			}
		}

		// 한 기기가 느려도 다른 기기가 기다리지 않게 동시에 보낸다. 괄호를 벗어날 때 모두 끝나기를 기다린다.
		List<Delivery> deliveries = new ArrayList<>();
		try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
			for (Outgoing outgoing : outgoings) {
				deliveries.add(new Delivery(outgoing.subscription(),
						executor.submit(() -> pushSender.send(outgoing.subscription(), outgoing.message()))));
			}
		}

		int sent = 0;
		int gone = 0;
		int failed = 0;
		for (Delivery delivery : deliveries) {
			switch (resultOf(delivery)) {
				case SENT -> sent++;
				case GONE -> {
					gone++;
					PushSubscription subscription = delivery.subscription();
					subscriptionRepository.removeGone(subscription.getId(), subscription.getEndpoint());
				}
				case FAILED -> failed++;
			}
		}
		log.info("알림: 보냄 {}, 없어진 주소 {}, 실패 {}, 신청할 수 없는 날이라 안 보냄 {}", sent, gone, failed, notTheirDay);
		if (failed > 0) {
			log.error("알림 {}개를 보내지 못했어요", failed);
		}
		return new AlertResult(sent, failed);
	}

	private Result resultOf(Delivery delivery) {
		if (delivery.result().state() == Future.State.SUCCESS) {
			return delivery.result().resultNow();
		}
		log.warn("알림을 보내다 오류가 났어요", delivery.result().exceptionNow());
		return Result.FAILED;
	}

	// 화면 쪽 web/public/sw.js가 이 모양을 읽어서 알림을 띄운다.
	private PushMessage createMessage(SeatChange opening, RegistrationPeriod period, LocalDateTime now) {
		String topic = "seat-" + opening.courseId();
		String body = "%s %s분반 · 여석 %d · %s 확인".formatted(opening.courseName(), opening.section(), opening.after(),
				now.format(TIME));
		if (period.getNote() != null) {
			body += "\n" + period.getNote();
		}
		String json = jsonMapper.writeValueAsString(
				Map.of("title", "자리가 났어요", "body", body, "tag", topic, "url", "/courses/" + opening.courseId()));
		return new PushMessage(topic, json);
	}
}
