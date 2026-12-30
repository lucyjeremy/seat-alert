package com.seatalert.seat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;
import com.seatalert.favorite.FavoriteRepository;
import com.seatalert.favorite.FavoriteService;
import com.seatalert.push.SeatAlerter;
import com.seatalert.registration.ClockConfig;
import com.seatalert.stats.DailyStat;
import com.seatalert.stats.DailyStatRepository;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import jakarta.persistence.EntityManager;

// @Transactional: 테스트가 끝나면 바뀐 데이터를 원래대로 돌린다.
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SeatCheckerTest {

	private static final Duration UNKNOWN_AFTER = Duration.ofMinutes(1);

	@Autowired
	private EntityManager entityManager;

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private SeatChecker seatChecker;

	@Autowired
	private SeatRecorder seatRecorder;

	@Autowired
	private SeatStream seatStream;

	@Autowired
	private SeatAlerter seatAlerter;

	@Autowired
	private FakeSeatSource fakeSeatSource;

	@Autowired
	private CourseRepository courseRepository;

	@Autowired
	private SeatHistoryRepository seatHistoryRepository;

	@Autowired
	private FavoriteService favoriteService;

	@Autowired
	private FavoriteRepository favoriteRepository;

	@Autowired
	private DailyStatRepository dailyStatRepository;

	private Course full; // 여석이 0인, 찜한 과목
	private Course open; // 자리가 있는, 찜한 과목
	private Course notFavorite; // 여석이 0인데 아무도 찜하지 않은 과목

	@BeforeEach
	void setUp() {
		List<Course> courses = courseRepository.findAll();
		List<Course> fullCourses = courses.stream().filter(course -> course.getSeatsLeft() == 0).toList();
		full = fullCourses.get(0);
		notFavorite = fullCourses.get(1);
		open = courses.stream().filter(course -> course.getSeatsLeft() >= 2).findFirst().orElseThrow();

		String phone = UUID.randomUUID().toString();
		favoriteService.add(phone, full.getId());
		favoriteService.add(phone, open.getId());

		// 전에 한 번 확인한 적이 있는 과목으로 만든다. 처음 확인하는 것은 따로 시험한다.
		full.updateSeats(0, Instant.now());
		open.updateSeats(open.getSeatsLeft(), Instant.now());
	}

	@AfterEach
	void tearDown() {
		fakeSeatSource.reset();
		seatChecker.check(); // 못 읽고 있던 기록도 지운다
	}

	// DB에 적힌 대로 다시 읽는다. 한꺼번에 고치는 SQL은 이미 읽어둔 과목을 바꾸지 않는다.
	private void reload() {
		entityManager.flush();
		entityManager.clear();
		full = courseRepository.findById(full.getId()).orElseThrow();
	}

	private SeatChecker createChecker(SeatSource source, Duration unknownAfter) {
		return new SeatChecker(courseRepository, source, seatRecorder, seatStream, seatAlerter, dailyStatRepository,
				unknownAfter);
	}

	@Test
	void 영에서_늘어난_과목만_찾고_바뀐_것은_모두_기록한다() {
		fakeSeatSource.changeSeats(full.getId(), 3);
		fakeSeatSource.changeSeats(open.getId(), open.getSeatsLeft() + 1);

		assertThat(seatChecker.check().openings()).extracting(SeatChange::courseId).containsExactly(full.getId());
		assertThat(full.getSeatsLeft()).isEqualTo(3);
		assertThat(seatHistoryRepository.countByCourseId(full.getId())).isEqualTo(1);
		assertThat(seatHistoryRepository.countByCourseId(open.getId())).isEqualTo(1);
	}

	@Test
	void 처음_확인한_과목은_원래_있던_자리를_새_자리로_착각하지_않는다() {
		favoriteService.add(UUID.randomUUID().toString(), notFavorite.getId());
		fakeSeatSource.changeSeats(notFavorite.getId(), 15);

		assertThat(seatChecker.check().openings()).isEmpty();
		assertThat(notFavorite.getSeatsLeft()).isEqualTo(15);
		assertThat(seatHistoryRepository.countByCourseId(notFavorite.getId())).isZero();

		// 한 번 확인한 뒤부터는 꽉 찼다가 나는 자리를 찾는다.
		fakeSeatSource.changeSeats(notFavorite.getId(), 0);
		seatChecker.check();
		fakeSeatSource.changeSeats(notFavorite.getId(), 1);
		assertThat(seatChecker.check().openings()).hasSize(1);
	}

	@Test
	void 아무도_안_보는_동안_난_자리는_새_자리로_착각하지_않는다() {
		full.updateSeats(0, Instant.now().minus(Duration.ofDays(3)));
		favoriteRepository.deleteAllInBatch();
		reload();
		fakeSeatSource.changeSeats(full.getId(), 5);
		favoriteService.add(UUID.randomUUID().toString(), full.getId());
		reload();

		assertThat(seatChecker.check().openings()).isEmpty();
		reload();
		assertThat(full.getSeatsLeft()).isEqualTo(5);
		// 언제 난 자리인지 모르니 '0에서 늘었다'가 아니라 지금 여석만 남긴다.
		assertThat(seatHistoryRepository.findAll()).filteredOn(record -> record.getSeatsAfter() == 5)
				.singleElement().returns(5, SeatHistory::getSeatsBefore);

		// 다시 확인하기 시작한 뒤에 나는 자리는 찾는다.
		fakeSeatSource.changeSeats(full.getId(), 0);
		seatChecker.check();
		reload();
		fakeSeatSource.changeSeats(full.getId(), 1);
		assertThat(seatChecker.check().openings()).hasSize(1);
	}

	@Test
	void 쉬었다가_다시_확인했을_때_여석이_그대로여도_그다음에_난_자리는_찾는다() {
		full.updateSeats(0, Instant.now().minus(Duration.ofDays(3)));
		favoriteRepository.deleteAllInBatch();
		reload();
		favoriteService.add(UUID.randomUUID().toString(), full.getId());
		reload();

		assertThat(seatChecker.check().openings()).isEmpty();
		reload();
		assertThat(seatHistoryRepository.countByCourseId(full.getId())).isZero();
		fakeSeatSource.changeSeats(full.getId(), 1);
		assertThat(seatChecker.check().openings()).hasSize(1);
	}

	@Test
	void 하트를_뺀_지_오래된_과목을_다시_찜해도_그사이에_난_자리를_새_자리로_착각하지_않는다() {
		Instant longAgo = Instant.now().minus(Duration.ofDays(3));
		full.updateSeats(0, longAgo);
		favoriteRepository.deleteAllInBatch();
		courseRepository.flush();
		courseRepository.markUnwatched(full.getId(), longAgo);
		reload();
		fakeSeatSource.changeSeats(full.getId(), 5);
		favoriteService.add(UUID.randomUUID().toString(), full.getId());
		reload();

		assertThat(seatChecker.check().openings()).isEmpty();
	}

	@Test
	void 쉬는_동안_자리가_다_찼으면_언제_찼는지_모른다고_기록한다() {
		full.updateSeats(3, Instant.now().minus(Duration.ofDays(3)));
		favoriteRepository.deleteAllInBatch();
		reload();
		fakeSeatSource.changeSeats(full.getId(), 0);
		favoriteService.add(UUID.randomUUID().toString(), full.getId());
		reload();

		assertThat(seatChecker.check().openings()).isEmpty();
		assertThat(seatHistoryRepository.findAll()).filteredOn(record -> record.getSeatsAfter() == 0)
				.singleElement().returns(0, SeatHistory::getSeatsBefore);
	}

	@Test
	void 쉬었다가_다시_확인했을_때_자리가_그대로_있어도_쉬었다고_기록한다() {
		full.updateSeats(1, Instant.now().minus(Duration.ofDays(3)));
		favoriteRepository.deleteAllInBatch();
		reload();
		fakeSeatSource.changeSeats(full.getId(), 1);
		favoriteService.add(UUID.randomUUID().toString(), full.getId());
		reload();

		// 그사이에 다 찼다가 다시 났을 수도 있어서, 자리가 계속 있었다고 하면 안 된다.
		assertThat(seatChecker.check().openings()).isEmpty();
		assertThat(seatHistoryRepository.findAll()).filteredOn(record -> record.getSeatsAfter() == 1)
				.singleElement().returns(1, SeatHistory::getSeatsBefore);
	}

	// 확인한 시각은 여석이 그대로면 가끔만 적는다. 그래서 확인하는 간격(시험에서는 1일)보다 조금 오래됐어도 쉰 것이 아니다.
	@Test
	void 하트를_뺐다가_바로_다시_누르면_그사이에_난_자리를_알린다() {
		full.updateSeats(0, Instant.now().minus(Duration.ofDays(1).plusSeconds(30)));
		favoriteRepository.deleteAllInBatch();
		reload();
		fakeSeatSource.changeSeats(full.getId(), 5);
		favoriteService.add(UUID.randomUUID().toString(), full.getId());
		reload();

		assertThat(seatChecker.check().openings()).hasSize(1);
	}

	@Test
	void 여석을_오래_못_읽던_중에_하트를_뺐다가_바로_다시_눌러도_그사이에_난_자리를_알린다() {
		String phone = UUID.randomUUID().toString();
		full.updateSeats(0, Instant.now().minus(Duration.ofDays(3)));
		favoriteRepository.deleteAllInBatch();
		favoriteRepository.flush();
		favoriteService.add(phone, full.getId());
		courseRepository.flush();
		entityManager.createQuery("update Course c set c.seatsOutdated = false").executeUpdate(); // 계속 찜하고 있던 것으로 만든다
		reload();

		favoriteService.remove(phone, full.getId());
		favoriteService.add(phone, full.getId());
		reload();
		fakeSeatSource.changeSeats(full.getId(), 5);

		assertThat(seatChecker.check().openings()).hasSize(1);
	}

	@Test
	void 찜하지_않은_과목의_하트를_풀라고_해도_쉰_과목인_것을_잊지_않는다() {
		String phone = UUID.randomUUID().toString();
		favoriteService.add(phone, open.getId()); // 기기를 저장해 둔다
		full.updateSeats(0, Instant.now().minus(Duration.ofDays(3)));
		courseRepository.flush();
		entityManager.createQuery("delete from Favorite f where f.courseId = :id").setParameter("id", full.getId())
				.executeUpdate();

		favoriteService.remove(phone, full.getId());
		favoriteService.add(phone, full.getId());
		reload();
		fakeSeatSource.changeSeats(full.getId(), 5);

		assertThat(seatChecker.check().openings()).isEmpty();
	}

	@Test
	void 서버가_오래_꺼져_있던_동안_난_자리는_누가_새로_찜해도_알린다() {
		full.updateSeats(0, Instant.now().minus(Duration.ofDays(3)));
		reload();
		fakeSeatSource.changeSeats(full.getId(), 5);
		favoriteService.add(UUID.randomUUID().toString(), full.getId());
		reload();

		assertThat(seatChecker.check().openings()).hasSize(1);
	}

	@Test
	void DB가_막혀서_못_알린_자리는_다음_확인_때_다시_알린다() {
		SeatAlerter blocked = mock(SeatAlerter.class);
		when(blocked.alert(anyList(), any())).thenThrow(new IllegalStateException("DB가 막힘")).thenReturn(1);
		SeatChecker checker = new SeatChecker(courseRepository, fakeSeatSource, seatRecorder, seatStream, blocked,
				dailyStatRepository, UNKNOWN_AFTER);

		fakeSeatSource.changeSeats(full.getId(), 3);
		assertThat(checker.check().alerts()).isZero();

		fakeSeatSource.changeSeats(full.getId(), 2); // 그사이 한 자리가 찼다
		assertThat(checker.check().alerts()).isEqualTo(1);
		// 이번에 읽은 여석도 모두 넘긴다. 신청할 날을 기다리던 알림이 그것을 보고 나간다.
		verify(blocked).alert(argThat(changes -> changes.size() == 1 && changes.getFirst().after() == 2),
				eq(Map.of(full.getId(), 2, open.getId(), open.getSeatsLeft())));

		checker.check(); // 알린 다음에는 또 알리지 않는다
		verify(blocked).alert(eq(List.of()), any());
	}

	@Test
	void 열린_화면에_못_보내도_알림은_가고_오류는_한_번만_남긴다() {
		SeatStream broken = mock(SeatStream.class);
		doThrow(new IllegalStateException("화면에 보내기 실패")).when(broken).publish(any(), any(), any(), any());
		SeatAlerter alerter = mock(SeatAlerter.class);
		when(alerter.alert(anyList(), any())).thenReturn(1);
		SeatChecker checker = new SeatChecker(courseRepository, fakeSeatSource, seatRecorder, broken, alerter,
				dailyStatRepository, UNKNOWN_AFTER);

		Logger logger = (Logger) LoggerFactory.getLogger(SeatChecker.class);
		ListAppender<ILoggingEvent> logs = new ListAppender<>();
		logs.start();
		logger.addAppender(logs);
		try {
			fakeSeatSource.changeSeats(full.getId(), 3);
			assertThat(checker.check().alerts()).isEqualTo(1);

			// 누구에게 알릴지 정하다가 DB가 느려져도 화면은 늦지 않게 먼저 보낸다.
			InOrder order = inOrder(broken, alerter);
			order.verify(broken).publish(any(), any(), any(), any());
			order.verify(alerter).alert(argThat(changes -> changes.size() == 1 && changes.getFirst().after() == 3), any());

			// 1초마다 남기면 Sentry가 한 시간에 받는 20개를 금방 다 써서, 진짜 알림 오류를 놓친다.
			checker.check();
			checker.check();
			assertThat(logs.list).filteredOn(event -> event.getLevel() == Level.ERROR).hasSize(1);
		}
		finally {
			logger.detachAppender(logs);
		}
	}

	@Test
	void 다시_알리기_전에_자리가_다_차면_알리지_않는다() {
		SeatAlerter blocked = mock(SeatAlerter.class);
		when(blocked.alert(anyList(), any())).thenThrow(new IllegalStateException("DB가 막힘")).thenReturn(0);
		SeatChecker checker = new SeatChecker(courseRepository, fakeSeatSource, seatRecorder, seatStream, blocked,
				dailyStatRepository, UNKNOWN_AFTER);

		fakeSeatSource.changeSeats(full.getId(), 3);
		checker.check();
		fakeSeatSource.changeSeats(full.getId(), 0);
		checker.check();

		verify(blocked).alert(eq(List.of()), any());
	}

	@Test
	void 같은_자리를_두_번_찾지_않는다() {
		fakeSeatSource.changeSeats(full.getId(), 3);

		assertThat(seatChecker.check().openings()).hasSize(1);
		assertThat(seatChecker.check().openings()).isEmpty();
		assertThat(seatHistoryRepository.countByCourseId(full.getId())).isEqualTo(1);
	}

	@Test
	void 다시_꽉_찼다가_또_자리가_나면_또_찾는다() {
		for (int seats : new int[] { 1, 0, 2 }) {
			fakeSeatSource.changeSeats(full.getId(), seats);
			assertThat(seatChecker.check().openings()).hasSize(seats > 0 ? 1 : 0);
		}
	}

	@Test
	void 아무도_찜하지_않은_과목은_읽지_않는다() {
		fakeSeatSource.changeSeats(notFavorite.getId(), 5);

		assertThat(seatChecker.check().openings()).isEmpty();
		assertThat(notFavorite.getSeatsLeft()).isZero();
		assertThat(notFavorite.getSeatsCheckedAt()).isNull();
	}

	@Test
	void 읽기에_실패하면_여석을_그대로_두고_다시_읽혀도_가짜_알림이_없다() {
		int seatsBefore = open.getSeatsLeft();
		fakeSeatSource.setFailing(true);
		seatChecker.check();

		assertThat(open.getSeatsLeft()).isEqualTo(seatsBefore);

		fakeSeatSource.setFailing(false);
		assertThat(seatChecker.check().openings()).isEmpty();
		assertThat(seatHistoryRepository.countByCourseId(open.getId())).isZero();
	}

	@Test
	void 잠깐_못_읽은_것은_괜찮고_오래_못_읽으면_확인_안_됨이고_다시_읽히면_풀린다() {
		SeatChecker patient = createChecker(fakeSeatSource, UNKNOWN_AFTER);
		SeatChecker impatient = createChecker(fakeSeatSource, Duration.ZERO); // 못 읽자마자 오래됐다고 본다
		fakeSeatSource.setFailing(true);

		assertThat(patient.check().readFailed()).isTrue();
		assertThat(patient.isUnknown(open.getId())).isFalse();
		impatient.check();
		assertThat(impatient.isUnknown(open.getId())).isTrue();
		assertThat(impatient.countUnknown()).isEqualTo(2);
		assertThat(impatient.isUnknown(notFavorite.getId())).isFalse();

		fakeSeatSource.setFailing(false);
		assertThat(impatient.check().readFailed()).isFalse();
		assertThat(impatient.isUnknown(open.getId())).isFalse();
	}

	@Test
	void 일부만_읽었거나_이상한_숫자가_오면_그_과목만_실패로_본다() {
		int seatsBefore = open.getSeatsLeft();
		SeatChecker checker = createChecker(courses -> Map.of(full.getId(), 1, open.getId(), -1), Duration.ZERO);

		assertThat(checker.check().readFailed()).isFalse();
		assertThat(full.getSeatsLeft()).isEqualTo(1);
		assertThat(checker.isUnknown(full.getId())).isFalse();
		assertThat(open.getSeatsLeft()).isEqualTo(seatsBefore);
		assertThat(checker.isUnknown(open.getId())).isTrue();
	}

	@Test
	void 여석이_그대로면_확인한_시각만_가끔_고친다() {
		Instant justNow = Instant.now().minusSeconds(3);
		Instant longAgo = Instant.now().minusSeconds(30);
		full.updateSeats(0, justNow);
		open.updateSeats(open.getSeatsLeft(), longAgo);

		seatChecker.check();
		entityManager.clear();

		assertThat(courseRepository.findById(full.getId()).orElseThrow().getSeatsCheckedAt())
				.isCloseTo(justNow, within(1, ChronoUnit.MILLIS));
		assertThat(courseRepository.findById(open.getId()).orElseThrow().getSeatsCheckedAt()).isAfter(justNow);
	}

	@Test
	void 확인한_횟수와_실패한_횟수를_그날_줄에_더한다() {
		SeatChecker partlyFailing = createChecker(courses -> Map.of(full.getId(), 0), UNKNOWN_AFTER);
		seatChecker.check();
		fakeSeatSource.setFailing(true);
		seatChecker.check(); // 아예 못 읽음
		partlyFailing.check(); // 한 과목만 못 읽음

		DailyStat today = dailyStatRepository.findById(LocalDate.now(ClockConfig.KOREA)).orElseThrow();
		assertThat(today.getChecks()).isEqualTo(3);
		assertThat(today.getFailedChecks()).isEqualTo(2);
		assertThat(today.getAlertsSent()).isZero();
	}

	@Test
	void 찜한_과목이_없으면_세지_않지만_확인이_돌았다는_건_남긴다() {
		favoriteRepository.deleteAllInBatch();
		Instant before = Instant.now();
		seatChecker.check();

		assertThat(dailyStatRepository.count()).isZero();
		assertThat(seatChecker.getLastRunAt()).isAfterOrEqualTo(before);
	}

	@Test
	void 확인한_시각을_화면에_보내준다() throws Exception {
		seatChecker.check();
		courseRepository.flush();

		mockMvc.perform(get("/api/seats"))
				.andExpect(status().isOk())
				.andExpect(header().string("CDN-Cache-Control", "max-age=1"))
				.andExpect(header().doesNotExist("Set-Cookie")) // 쿠키가 있으면 Vercel이 갖고 있지 않는다
				.andExpect(jsonPath("$[?(@.courseId == %d)].seatsLeft".formatted(open.getId())).value(open.getSeatsLeft()))
				.andExpect(jsonPath("$[?(@.courseId == %d)].checkedAt".formatted(open.getId())).isNotEmpty())
				.andExpect(jsonPath("$[?(@.courseId == %d)].unknown".formatted(open.getId())).value(false))
				.andExpect(jsonPath("$[?(@.courseId == %d)].watched".formatted(open.getId())).value(true))
				// 확인한 적 없는 과목은 보내지 않는다. 처음 넣은 숫자를 지금 여석으로 착각하지 않게.
				.andExpect(jsonPath("$[?(@.courseId == %d)]".formatted(notFavorite.getId())).isEmpty());
	}

	@Test
	void 개발용_주소는_따로_켜지_않으면_없다() throws Exception {
		mockMvc.perform(get("/api/dev/seats")).andExpect(status().isNotFound());
		mockMvc.perform(post("/api/dev/seats/check")).andExpect(status().isNotFound());
	}
}
