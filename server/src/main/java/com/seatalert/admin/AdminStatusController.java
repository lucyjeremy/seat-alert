package com.seatalert.admin;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatalert.course.CourseRepository;
import com.seatalert.registration.ClockConfig;
import com.seatalert.seat.SeatChecker;
import com.seatalert.stats.DailyStat;
import com.seatalert.stats.DailyStatRepository;

// 서버가 여석을 잘 확인하고 있는지 알려주는 관리자 주소
@AdminOnly
@RestController
@RequestMapping("/api/admin/status")
public class AdminStatusController {

	private static final int DAYS = 7;
	// 과목이 많거나 DB가 느려서 확인이 몇 초 늦는 것은 멈춘 게 아니다.
	private static final Duration MIN_LATE = Duration.ofMinutes(1);

	// lastCheckedAt: 여석을 마지막으로 제대로 읽은 시각. 읽은 적이 없으면 null
	// watchedCourses: 누가 찜해서 지금 확인하는 과목 수
	// unknownCourses: 그중 이어서 못 읽어 화면에 '지금 확인 안 됨'이 뜬 과목 수
	// late: 확인이 제때 돌지 않고 있으면 true
	// days: 오늘부터 거꾸로 7일
	record Status(Instant lastCheckedAt, int watchedCourses, int unknownCourses, boolean late, List<Day> days) {
	}

	record Day(LocalDate date, int checks, int failedChecks, int alertsSent, int alertsFailed) {

		static Day from(DailyStat stat) {
			return new Day(stat.getStatDate(), stat.getChecks(), stat.getFailedChecks(), stat.getAlertsSent(),
					stat.getAlertsFailed());
		}
	}

	private final CourseRepository courseRepository;
	private final DailyStatRepository dailyStatRepository;
	private final SeatChecker seatChecker;
	private final Duration lateAfter;

	AdminStatusController(CourseRepository courseRepository, DailyStatRepository dailyStatRepository,
			SeatChecker seatChecker, @Value("${seat-alert.check-interval}") Duration checkInterval) {
		this.courseRepository = courseRepository;
		this.dailyStatRepository = dailyStatRepository;
		this.seatChecker = seatChecker;
		// 간격의 세 배가 지나도록 안 돌았으면 늦은 것으로 본다.
		Duration threeTurns = checkInterval.multipliedBy(3);
		this.lateAfter = threeTurns.compareTo(MIN_LATE) > 0 ? threeTurns : MIN_LATE;
	}

	@GetMapping
	public Status get() {
		boolean late = seatChecker.getLastRunAt().isBefore(Instant.now().minus(lateAfter));
		return new Status(courseRepository.findLastCheckedAt(), courseRepository.findFavorited().size(),
				seatChecker.countUnknown(), late, findDays());
	}

	// 기록이 없는 날도 0으로 채워서 늘 7일을 돌려준다.
	private List<Day> findDays() {
		LocalDate today = LocalDate.now(ClockConfig.KOREA);
		Map<LocalDate, DailyStat> stats = dailyStatRepository.findByStatDateGreaterThanEqual(today.minusDays(DAYS - 1))
				.stream()
				.collect(Collectors.toMap(DailyStat::getStatDate, Function.identity()));
		return IntStream.range(0, DAYS)
				.mapToObj(today::minusDays)
				.map(date -> Day.from(stats.getOrDefault(date, new DailyStat(date))))
				.toList();
	}
}
