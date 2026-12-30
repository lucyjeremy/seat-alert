package com.seatalert.admin;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;
import com.seatalert.favorite.FavoriteService;
import com.seatalert.registration.ClockConfig;
import com.seatalert.stats.DailyStatRepository;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminStatusTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private AccessTokens accessTokens;

	@Autowired
	private DailyStatRepository dailyStatRepository;

	@Autowired
	private CourseRepository courseRepository;

	@Autowired
	private FavoriteService favoriteService;

	@Test
	void 아직_아무_일이_없어도_7일을_0으로_채워_보여준다() throws Exception {
		getStatus().andExpect(status().isOk())
				.andExpect(jsonPath("$.lastCheckedAt").isEmpty())
				.andExpect(jsonPath("$.watchedCourses").value(0))
				.andExpect(jsonPath("$.unknownCourses").value(0))
				.andExpect(jsonPath("$.late").value(false))
				.andExpect(jsonPath("$.days.length()").value(7))
				.andExpect(jsonPath("$.days[6].checks").value(0));
	}

	@Test
	void 날마다_더한_숫자를_오늘부터_거꾸로_보여준다() throws Exception {
		LocalDate today = LocalDate.now(ClockConfig.KOREA);
		dailyStatRepository.addCheck(today, 0);
		dailyStatRepository.addAlerts(today, 3, 1);
		dailyStatRepository.addCheck(today, 1);
		dailyStatRepository.addAlerts(today, 2, 0);
		dailyStatRepository.addAlerts(today.minusDays(6), 7, 0);
		dailyStatRepository.addAlerts(today.minusDays(7), 99, 0); // 7일보다 오래돼서 안 보인다

		getStatus().andExpect(jsonPath("$.days[0].date").value(today.toString()))
				.andExpect(jsonPath("$.days[0].checks").value(2))
				.andExpect(jsonPath("$.days[0].failedChecks").value(1))
				.andExpect(jsonPath("$.days[0].alertsSent").value(5))
				.andExpect(jsonPath("$.days[0].alertsFailed").value(1))
				.andExpect(jsonPath("$.days[1].alertsSent").value(0))
				.andExpect(jsonPath("$.days[6].alertsSent").value(7))
				.andExpect(jsonPath("$.days.length()").value(7));
	}

	@Test
	void 지금_확인하는_과목_수와_마지막으로_읽은_시각을_보여준다() throws Exception {
		Course course = courseRepository.findAll().getFirst();
		favoriteService.add(UUID.randomUUID().toString(), course.getId());
		favoriteService.add(UUID.randomUUID().toString(), course.getId());
		course.updateSeats(course.getSeatsLeft(), Instant.parse("2026-12-30T01:02:03Z"));

		getStatus().andExpect(jsonPath("$.watchedCourses").value(1))
				.andExpect(jsonPath("$.lastCheckedAt").value("2026-12-30T01:02:03Z"));
	}

	private ResultActions getStatus() throws Exception {
		return mockMvc.perform(get("/api/admin/status")
				.header("Authorization", "Bearer " + accessTokens.create(Instant.now())));
	}
}
