package com.seatalert.push;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import com.seatalert.push.PushSender.Result;
import com.seatalert.registration.ClockConfig;
import com.seatalert.seat.SeatChange;
import com.seatalert.stats.DailyStatRepository;

import jakarta.annotation.PreDestroy;

// 자리 알림을 보낸다. 누구에게 무엇을 보낼지는 AlertPlanner가 정한다.
@Component
public class SeatAlerter {

	private static final Logger log = LoggerFactory.getLogger(SeatAlerter.class);

	// 서버를 끌 때 보내던 알림을 기다리는 시간. 답이 없는 회사 때문에 서버가 안 꺼지지 않게 한다.
	private static final Duration FINISH_TIME = Duration.ofSeconds(20);

	private record Delivery(PushSubscription subscription, Future<Result> result) {
	}

	private final AlertPlanner alertPlanner;
	private final PushSubscriptionRepository subscriptionRepository;
	private final DailyStatRepository dailyStatRepository;
	private final PushSender pushSender;
	private final ExecutorService background = Executors.newVirtualThreadPerTaskExecutor();

	SeatAlerter(AlertPlanner alertPlanner, PushSubscriptionRepository subscriptionRepository,
			DailyStatRepository dailyStatRepository, PushSender pushSender) {
		this.alertPlanner = alertPlanner;
		this.subscriptionRepository = subscriptionRepository;
		this.dailyStatRepository = dailyStatRepository;
		this.pushSender = pushSender;
	}

	// 보내기는 뒤에 맡기고, 몇 개를 맡겼는지만 돌려준다.
	// 알림 회사의 답을 기다리면, 한 회사가 답을 안 할 때 여석 확인과 다른 과목의 알림까지 멈춘다.
	// DB를 못 읽으면 하나도 보내지 않고 예외를 던진다. 부른 쪽이 통째로 다시 부탁하면 된다.
	public int alert(List<SeatChange> openings, Map<Long, Integer> seats) {
		List<SeatAlert> alerts = alertPlanner.plan(openings, seats);
		if (!alerts.isEmpty()) {
			background.execute(() -> sendAndCount(alerts));
		}
		return alerts.size();
	}

	private void sendAndCount(List<SeatAlert> alerts) {
		LocalDate today = LocalDate.now(ClockConfig.KOREA);
		try {
			AlertResult result = sendAll(alerts);
			dailyStatRepository.addAlerts(today, result.sent(), result.failed());
		}
		catch (RuntimeException e) {
			log.error("알림을 보낸 뒤 결과를 저장하지 못했어요", e);
		}
	}

	// 모두 보내고 답을 받을 때까지 기다린다.
	AlertResult sendAll(List<SeatAlert> alerts) {
		// 한 기기가 느려도 다른 기기가 기다리지 않게 동시에 보낸다. 괄호를 벗어날 때 모두 끝나기를 기다린다.
		List<Delivery> deliveries = new ArrayList<>();
		try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
			for (SeatAlert alert : alerts) {
				deliveries.add(new Delivery(alert.subscription(),
						executor.submit(() -> pushSender.send(alert.subscription(), alert.message()))));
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
		log.info("알림: 보냄 {}, 없어진 주소 {}, 실패 {}", sent, gone, failed);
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

	// 서버를 끌 때 보내던 알림은 마저 보낸다.
	@PreDestroy
	void finish() throws InterruptedException {
		background.shutdown();
		if (!background.awaitTermination(FINISH_TIME.toSeconds(), TimeUnit.SECONDS)) {
			log.warn("서버를 끄느라 보내던 알림을 그만뒀어요");
			background.shutdownNow();
		}
	}
}
