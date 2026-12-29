package com.seatalert.seat;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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

	// 이만큼 이어서 못 읽으면 화면에 '지금 확인 안 됨'을 띄운다.
	static final int FAILURES_BEFORE_UNKNOWN = 3;

	private final CourseRepository courseRepository;
	private final SeatSource seatSource;
	private final SeatRecorder seatRecorder;
	private final SeatAlerter seatAlerter;
	private final DailyStatRepository dailyStatRepository;

	// 과목 id별로 이어서 실패한 횟수
	private final Map<Long, Integer> failures = new ConcurrentHashMap<>();

	// 자리는 났는데 DB가 막혀서 아직 못 알린 것. 다음 확인 때 다시 알린다.
	private List<SeatChange> notAlerted = List.of();

	// 확인이 마지막으로 끝까지 돈 시각. 서버를 켠 때부터 센다.
	private volatile Instant lastRunAt = Instant.now();

	SeatChecker(CourseRepository courseRepository, SeatSource seatSource, SeatRecorder seatRecorder,
			SeatAlerter seatAlerter, DailyStatRepository dailyStatRepository) {
		this.courseRepository = courseRepository;
		this.seatSource = seatSource;
		this.seatRecorder = seatRecorder;
		this.seatAlerter = seatAlerter;
		this.dailyStatRepository = dailyStatRepository;
	}

	// 0에서 늘어난 과목만 찾아서 알림을 보낸다.
	// synchronized: 두 번이 겹쳐 돌면 같은 자리를 두 번 찾을 수 있어서 한 번에 하나만 돌게 한다.
	public synchronized CheckResult check() {
		List<Course> courses = courseRepository.findFavorited();
		Map<Long, Integer> seats = readSeats(courses);
		countFailures(courses, seats);

		List<SeatChange> openings = seatRecorder.save(seats).stream().filter(SeatChange::isOpening).toList();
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
		return new CheckResult(openings, alerts.sent());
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

	// 이번 차례는 다른 서버가 맡았다. 이 서버도 제때 돌고 있다는 것만 남긴다.
	void skip() {
		lastRunAt = Instant.now();
	}

	public Instant getLastRunAt() {
		return lastRunAt;
	}

	public boolean isUnknown(Long courseId) {
		return failures.getOrDefault(courseId, 0) >= FAILURES_BEFORE_UNKNOWN;
	}

	public int countUnknown() {
		return (int) failures.values().stream().filter(count -> count >= FAILURES_BEFORE_UNKNOWN).count();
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

	private void countFailures(List<Course> courses, Map<Long, Integer> seats) {
		Set<Long> checkedIds = courses.stream().map(Course::getId).collect(Collectors.toSet());
		failures.keySet().retainAll(checkedIds); // 이제 아무도 찜하지 않은 과목은 잊는다
		int newlyUnknown = 0;
		for (Long id : checkedIds) {
			if (seats.containsKey(id)) {
				failures.remove(id);
			}
			else if (failures.merge(id, 1, Integer::sum) == FAILURES_BEFORE_UNKNOWN) {
				newlyUnknown++;
			}
		}
		// '지금 확인 안 됨'이 막 뜬 때만 한 번 남긴다. 계속 못 읽는 동안 1분마다 남기지 않는다.
		if (newlyUnknown > 0) {
			log.error("여석을 {}번 이어서 못 읽은 과목이 {}개 생겼어요", FAILURES_BEFORE_UNKNOWN, newlyUnknown);
		}
	}
}
