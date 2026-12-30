package com.seatalert.seat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;
import com.seatalert.push.AlertResult;
import com.seatalert.push.SeatAlerter;
import com.seatalert.registration.ClockConfig;
import com.seatalert.stats.DailyStatRepository;

// 누가 찜한 과목의 여석을 확인한다. SeatCheckSchedule이 정해진 간격마다 부른다.
@Component
public class SeatChecker {

	private static final Logger log = LoggerFactory.getLogger(SeatChecker.class);

	// 여석이 그대로면 확인한 시각만 이 간격으로 적는다. 1초마다 모든 과목을 다시 적으면 서버가 버겁다.
	private static final Duration CHECKED_AT_STEP = Duration.ofSeconds(10);

	private final CourseRepository courseRepository;
	private final SeatSource seatSource;
	private final SeatRecorder seatRecorder;
	private final SeatStream seatStream;
	private final SeatAlerter seatAlerter;
	private final DailyStatRepository dailyStatRepository;
	private final Duration unknownAfter;

	// 과목 id별로 언제부터 못 읽고 있는지. 한 번이라도 읽히면 빠진다.
	private final Map<Long, Instant> failingSince = new HashMap<>();

	// 너무 오래 못 읽어서 화면에 '지금 확인 안 됨'을 띄운 과목
	private volatile Set<Long> unknown = Set.of();

	// 자리는 났는데 DB가 막혀서 아직 못 알린 것. 다음 확인 때 다시 알린다.
	private List<SeatChange> notAlerted = List.of();

	// 바로 앞의 확인에서도 열린 화면에 못 보냈는지
	private boolean streamFailing;

	// 확인이 마지막으로 끝까지 돈 시각. 서버를 켠 때부터 센다.
	private volatile Instant lastRunAt = Instant.now();

	SeatChecker(CourseRepository courseRepository, SeatSource seatSource, SeatRecorder seatRecorder,
			SeatStream seatStream, SeatAlerter seatAlerter, DailyStatRepository dailyStatRepository,
			@Value("${seat-alert.unknown-after}") Duration unknownAfter) {
		this.courseRepository = courseRepository;
		this.seatSource = seatSource;
		this.seatRecorder = seatRecorder;
		this.seatStream = seatStream;
		this.seatAlerter = seatAlerter;
		this.dailyStatRepository = dailyStatRepository;
		this.unknownAfter = unknownAfter;
	}

	// 0에서 늘어난 과목만 찾아서 알림을 보낸다.
	// synchronized: 두 번이 겹쳐 돌면 같은 자리를 두 번 찾을 수 있어서 한 번에 하나만 돌게 한다.
	public synchronized CheckResult check() {
		List<Course> courses = courseRepository.findFavorited();
		Map<Long, Integer> seats = readSeats(courses);
		findUnknown(courses, seats);

		List<SeatChange> openings = save(courses, seats).stream().filter(SeatChange::isOpening).toList();
		showOnScreens(courses, seats);
		for (SeatChange opening : openings) {
			log.info("자리가 났어요: {} {}분반, 0 -> {}", opening.courseName(), opening.section(), opening.after());
		}
		AlertResult alerts = alert(openings, seats);

		// 찜한 과목이 없으면 읽은 것도 없으니 세지 않는다.
		if (!courses.isEmpty()) {
			boolean failed = courses.stream().anyMatch(course -> !seats.containsKey(course.getId()));
			dailyStatRepository.addCheck(LocalDate.now(ClockConfig.KOREA), failed ? 1 : 0, alerts.sent(),
					alerts.failed());
		}
		lastRunAt = Instant.now();
		return new CheckResult(openings, alerts.sent(), !courses.isEmpty() && seats.isEmpty());
	}

	// 바뀐 과목과 처음 확인한 과목만 잠그고 저장한다. 나머지는 확인한 시각만 가끔 적는다.
	private List<SeatChange> save(List<Course> courses, Map<Long, Integer> seats) {
		Instant old = Instant.now().minus(CHECKED_AT_STEP);
		Map<Long, Integer> changed = new HashMap<>();
		List<Long> same = new ArrayList<>();
		for (Course course : courses) {
			Integer now = seats.get(course.getId());
			if (now == null) {
				continue; // 못 읽은 과목
			}
			if (course.getSeatsCheckedAt() == null || course.getSeatsLeft() != now) {
				changed.put(course.getId(), now);
			}
			else if (course.getSeatsCheckedAt().isBefore(old)) {
				same.add(course.getId());
			}
		}
		seatRecorder.saveCheckedAt(same);
		return seatRecorder.save(changed);
	}

	// 열린 화면에 바로 보낸다. 여기서 실패해도 알림은 꼭 나가야 한다.
	// 새 여석은 이미 저장돼서, 여기서 멈추면 다음 확인 때는 바뀐 것이 없어 보여 알림이 영영 안 간다.
	private void showOnScreens(List<Course> courses, Map<Long, Integer> seats) {
		try {
			seatStream.publish(courses, seats, unknown, Instant.now());
			streamFailing = false;
		}
		catch (RuntimeException e) {
			if (!streamFailing) {
				log.error("바뀐 여석을 열린 화면에 보내지 못했어요", e);
			}
			streamFailing = true;
		}
	}

	private AlertResult alert(List<SeatChange> openings, Map<Long, Integer> seats) {
		List<SeatChange> toAlert = new ArrayList<>(openings);
		// 지난번에 못 알린 자리는 아직 남아 있을 때만, 지금 숫자로 알린다.
		for (SeatChange missed : notAlerted) {
			int left = seats.getOrDefault(missed.courseId(), 0);
			boolean isAlreadyIn = openings.stream().anyMatch(opening -> opening.courseId().equals(missed.courseId()));
			if (left > 0 && !isAlreadyIn) {
				toAlert.add(new SeatChange(missed.courseId(), missed.courseName(), missed.section(), 0, left));
			}
		}
		try {
			AlertResult result = seatAlerter.alert(toAlert);
			notAlerted = List.of();
			return result;
		}
		catch (RuntimeException e) {
			notAlerted = toAlert;
			log.error("자리 난 과목 {}개를 알리지 못했어요. 다음 확인 때 다시 알려요", toAlert.size(), e);
			return AlertResult.NONE;
		}
	}

	// 이번 차례는 다른 서버가 맡았거나 쉬는 중이다. 이 서버도 제때 돌고 있다는 것만 남긴다.
	void skip() {
		lastRunAt = Instant.now();
	}

	public Instant getLastRunAt() {
		return lastRunAt;
	}

	public boolean isUnknown(Long courseId) {
		return unknown.contains(courseId);
	}

	public int countUnknown() {
		return unknown.size();
	}

	// 제대로 읽은 것만 돌려준다. 못 읽은 과목은 여석을 건드리지 않게 결과에서 빠진다.
	private Map<Long, Integer> readSeats(List<Course> courses) {
		if (courses.isEmpty()) {
			return Map.of();
		}
		try {
			Map<Long, Integer> seats = new HashMap<>(seatSource.read(courses));
			seats.values().removeIf(count -> count == null || count < 0);
			return seats;
		}
		catch (RuntimeException e) {
			log.warn("여석을 읽지 못했어요: {}", e.getMessage());
			return Map.of();
		}
	}

	private void findUnknown(List<Course> courses, Map<Long, Integer> seats) {
		Instant now = Instant.now();
		Set<Long> checkedIds = courses.stream().map(Course::getId).collect(Collectors.toSet());
		failingSince.keySet().retainAll(checkedIds); // 이제 아무도 찜하지 않은 과목은 잊는다
		failingSince.keySet().removeAll(seats.keySet()); // 읽힌 과목은 처음부터 다시 센다
		for (Long id : checkedIds) {
			if (!seats.containsKey(id)) {
				failingSince.putIfAbsent(id, now);
			}
		}

		Set<Long> before = unknown;
		unknown = failingSince.entrySet().stream()
				.filter(entry -> !entry.getValue().plus(unknownAfter).isAfter(now))
				.map(Map.Entry::getKey)
				.collect(Collectors.toUnmodifiableSet());
		// '지금 확인 안 됨'이 막 뜬 때만 한 번 남긴다. 계속 못 읽는 동안 확인할 때마다 남기지 않는다.
		long newlyUnknown = unknown.stream().filter(id -> !before.contains(id)).count();
		if (newlyUnknown > 0) {
			log.error("여석을 {}초 넘게 못 읽은 과목이 {}개 생겼어요", unknownAfter.toSeconds(), newlyUnknown);
		}
	}
}
