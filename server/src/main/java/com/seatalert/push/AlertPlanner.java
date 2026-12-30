package com.seatalert.push;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.favorite.Favorite;
import com.seatalert.favorite.FavoriteRepository;
import com.seatalert.registration.RegistrationPeriod;
import com.seatalert.registration.RegistrationPeriodRepository;
import com.seatalert.seat.SeatChange;

import tools.jackson.databind.json.JsonMapper;

// 자리가 난 과목을 찜한 기기 중에서 누구에게 무엇을 보낼지 정한다. 보내는 일은 SeatAlerter가 한다.
@Component
class AlertPlanner {

	private static final Logger log = LoggerFactory.getLogger(AlertPlanner.class);
	private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

	private final PushSubscriptionRepository subscriptionRepository;
	private final FavoriteRepository favoriteRepository;
	private final RegistrationPeriodRepository periodRepository;
	private final AlertSwitchRepository alertSwitchRepository;
	private final JsonMapper jsonMapper;
	private final Clock clock;

	AlertPlanner(PushSubscriptionRepository subscriptionRepository, FavoriteRepository favoriteRepository,
			RegistrationPeriodRepository periodRepository, AlertSwitchRepository alertSwitchRepository,
			JsonMapper jsonMapper, Clock clock) {
		this.subscriptionRepository = subscriptionRepository;
		this.favoriteRepository = favoriteRepository;
		this.periodRepository = periodRepository;
		this.alertSwitchRepository = alertSwitchRepository;
		this.jsonMapper = jsonMapper;
		this.clock = clock;
	}

	// openings에는 0에서 늘어난 과목만, seats에는 이번에 제대로 읽은 여석만 들어온다.
	// 중간에 실패하면 적어둔 것까지 모두 없던 일이 된다. 부른 쪽이 통째로 다시 부탁해도 두 번 가는 사람이 없다.
	@Transactional
	public List<SeatAlert> plan(List<SeatChange> openings, Map<Long, Integer> seats) {
		LocalDateTime now = LocalDateTime.now(clock);
		// 지금 알림을 보내는 기간. 겹치면 누구나 신청할 수 있는 기간을 먼저 본다.
		List<RegistrationPeriod> periods = periodRepository.findByEndsAtAfterOrderByStartsAt(now).stream()
				.filter(period -> period.isAlerts() && period.isOpen(now))
				.sorted(Comparator.comparing(RegistrationPeriod::hasCondition))
				.toList();
		List<Recipient> waiting = takeWaiting(seats, periods, now);
		if (openings.isEmpty() && waiting.isEmpty()) {
			return List.of();
		}
		// 멈춘 동안 난 자리와 멈춘 동안 신청이 시작된 자리는, 다시 켜도 나중에 몰아서 보내지 않는다.
		if (alertSwitchRepository.get().isStopped()) {
			log.warn("알림이 멈춰 있어서 자리 난 과목 {}개와 기다리던 알림 {}개를 보내지 않았어요", openings.size(), waiting.size());
			if (!openings.isEmpty()) {
				// 0에서 또 늘었으니 전부터 기다리던 자리는 이미 찼다. 그대로 두면 멈춘 동안 난 자리가 나중에 나간다.
				favoriteRepository.stopWaitingForCourses(openings.stream().map(SeatChange::courseId).toList());
			}
			return List.of();
		}

		List<SeatAlert> alerts = new ArrayList<>();
		// 조건이 있는 날에 알린 찜. 그날 신청할 수 없었던 사람도 있어서, 조건 없는 날에도 남아 있으면 한 번 더 알린다.
		List<Long> onConditionalDay = new ArrayList<>();
		int notTheirDay = 0;
		for (SeatChange opening : openings) {
			List<Long> notYet = new ArrayList<>();
			for (Recipient recipient : subscriptionRepository.findRecipients(opening.courseId())) {
				Optional<RegistrationPeriod> period = findPeriod(recipient, periods, now);
				if (period.isEmpty()) {
					notYet.add(recipient.favoriteId());
					continue;
				}
				if (period.get().hasCondition()) {
					onConditionalDay.add(recipient.favoriteId());
				}
				if (recipient.subscription() != null) {
					alerts.add(createAlert("자리가 났어요", recipient, opening.after(), period.get(), now));
				}
			}
			// 적어뒀다가 신청할 수 있는 날이 되면 알린다. 날짜를 아직 안 넣었어도 적어둔다. 날짜는 나중에 넣기도 한다.
			notTheirDay += notYet.size();
			if (!notYet.isEmpty()) {
				favoriteRepository.startWaiting(notYet, false);
			}
		}

		Set<Long> justOpened = openings.stream().map(SeatChange::courseId).collect(Collectors.toSet());
		for (Recipient recipient : waiting) {
			int left = seats.get(recipient.courseId());
			boolean isAlreadyIn = justOpened.contains(recipient.courseId()); // 바로 위에서 넣었다
			if (left <= 0 || isAlreadyIn) {
				continue;
			}
			RegistrationPeriod period = findPeriod(recipient, periods, now).orElseThrow();
			if (period.hasCondition()) {
				onConditionalDay.add(recipient.favoriteId());
			}
			if (recipient.subscription() != null) {
				alerts.add(createAlert("지금 신청할 수 있어요", recipient, left, period, now));
			}
		}
		if (!onConditionalDay.isEmpty()) {
			favoriteRepository.startWaiting(onConditionalDay, true);
		}
		log.info("보낼 알림 {}개, 신청할 수 없는 날이라 안 보냄 {}개", alerts.size(), notTheirDay);
		return alerts;
	}

	// 신청할 날을 기다리던 찜 중에서 이제 신청할 수 있는 것을 꺼낸다. 자리가 이미 다 찼어도 꺼내서 더 기다리지 않게 한다.
	// 여석을 못 읽은 과목은 자리가 남았는지 몰라서 다음 확인 때 다시 본다.
	private List<Recipient> takeWaiting(Map<Long, Integer> seats, List<RegistrationPeriod> periods, LocalDateTime now) {
		List<RegistrationPeriod> forEveryone = periods.stream().filter(period -> !period.hasCondition()).toList();
		List<Recipient> waiting = new ArrayList<>(takeWaiting(false, seats, periods, now));
		waiting.addAll(takeWaiting(true, seats, forEveryone, now)); // 조건이 있는 날에 이미 알린 찜
		return waiting;
	}

	private List<Recipient> takeWaiting(boolean alerted, Map<Long, Integer> seats, List<RegistrationPeriod> periods,
			LocalDateTime now) {
		if (periods.isEmpty()) {
			return List.of();
		}
		Map<Long, Recipient> ready = subscriptionRepository.findWaiting(alerted).stream()
				.filter(recipient -> seats.containsKey(recipient.courseId()))
				.filter(recipient -> findPeriod(recipient, periods, now).isPresent())
				.collect(Collectors.toMap(Recipient::favoriteId, recipient -> recipient));
		if (ready.isEmpty()) {
			return List.of();
		}
		// 서버가 두 대여도 먼저 잠근 쪽만 꺼낸다. 하나씩 꺼내면 1,000개에 1초가 넘게 걸려서 한꺼번에 한다.
		List<Long> taken = favoriteRepository.findWaitingForUpdate(ready.keySet(), alerted).stream()
				.map(Favorite::getId)
				.toList();
		if (!taken.isEmpty()) {
			favoriteRepository.stopWaiting(taken);
		}
		return taken.stream().map(ready::get).toList();
	}

	private Optional<RegistrationPeriod> findPeriod(Recipient recipient, List<RegistrationPeriod> periods,
			LocalDateTime now) {
		return periods.stream().filter(period -> period.sendsAlertTo(recipient.grade(), now)).findFirst();
	}

	// 화면 쪽 web/public/sw.js가 이 모양을 읽어서 알림을 띄운다.
	private SeatAlert createAlert(String title, Recipient recipient, int seatsLeft, RegistrationPeriod period,
			LocalDateTime now) {
		String topic = "seat-" + recipient.courseId();
		String body = "%s %s분반 · 여석 %d · %s 확인".formatted(recipient.courseName(), recipient.section(), seatsLeft,
				now.format(TIME));
		if (period.getNote() != null) {
			body += "\n" + period.getNote();
		}
		String json = jsonMapper.writeValueAsString(
				Map.of("title", title, "body", body, "tag", topic, "url", "/courses/" + recipient.courseId()));
		return new SeatAlert(recipient.subscription(), new PushMessage(topic, json));
	}
}
