package com.seatalert.seat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;
import com.seatalert.favorite.FavoriteService;
import com.seatalert.push.SeatAlerter;

// @Transactional: 테스트가 끝나면 바뀐 데이터를 원래대로 돌린다.
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SeatCheckerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private SeatChecker seatChecker;

	@Autowired
	private SeatRecorder seatRecorder;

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
	}

	@AfterEach
	void tearDown() {
		fakeSeatSource.reset();
		seatChecker.check(); // 이어서 실패한 횟수도 지운다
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
	void 세_번_이어서_실패하면_확인_안_됨이고_다시_읽히면_풀린다() {
		fakeSeatSource.setFailing(true);
		seatChecker.check();
		seatChecker.check();
		assertThat(seatChecker.isUnknown(open.getId())).isFalse();

		seatChecker.check();
		assertThat(seatChecker.isUnknown(open.getId())).isTrue();
		assertThat(seatChecker.isUnknown(notFavorite.getId())).isFalse();

		fakeSeatSource.setFailing(false);
		seatChecker.check();
		assertThat(seatChecker.isUnknown(open.getId())).isFalse();
	}

	@Test
	void 일부만_읽었거나_이상한_숫자가_오면_그_과목만_실패로_본다() {
		int seatsBefore = open.getSeatsLeft();
		SeatChecker checker = new SeatChecker(courseRepository, courses -> Map.of(full.getId(), 1, open.getId(), -1),
				seatRecorder, seatAlerter);

		for (int i = 0; i < SeatChecker.FAILURES_BEFORE_UNKNOWN; i++) {
			checker.check();
		}

		assertThat(full.getSeatsLeft()).isEqualTo(1);
		assertThat(checker.isUnknown(full.getId())).isFalse();
		assertThat(open.getSeatsLeft()).isEqualTo(seatsBefore);
		assertThat(checker.isUnknown(open.getId())).isTrue();
	}

	@Test
	void 확인한_시각을_화면에_보내준다() throws Exception {
		seatChecker.check();
		courseRepository.flush();

		mockMvc.perform(get("/api/courses"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == %d)].seatsCheckedAt".formatted(open.getId())).isNotEmpty())
				.andExpect(jsonPath("$[?(@.id == %d)].seatsUnknown".formatted(open.getId())).value(false));
	}

	@Test
	void 개발용_주소는_따로_켜지_않으면_없다() throws Exception {
		mockMvc.perform(get("/api/dev/seats")).andExpect(status().isNotFound());
		mockMvc.perform(post("/api/dev/seats/check")).andExpect(status().isNotFound());
	}
}
