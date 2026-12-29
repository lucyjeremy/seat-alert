package com.seatalert.seat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SeatHistoryApiTest {

	private static final String URL = "/api/courses/{id}/seat-history";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private CourseRepository courseRepository;

	@Autowired
	private SeatHistoryRepository seatHistoryRepository;

	private final Instant now = Instant.now();
	private Long courseId;
	private Long otherId;

	@BeforeEach
	void setUp() {
		List<Course> courses = courseRepository.findAll();
		courseId = courses.get(0).getId();
		otherId = courses.get(1).getId();
	}

	@Test
	void 그_과목의_최근_일주일_기록만_옛날_것부터_보내준다() throws Exception {
		save(courseId, 0, 2, Duration.ofHours(3));
		save(courseId, 2, 0, Duration.ofHours(1));
		save(courseId, 5, 0, Duration.ofDays(8));
		save(otherId, 0, 9, Duration.ofHours(2));

		mockMvc.perform(get(URL, courseId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[*].before", contains(0, 2)))
				.andExpect(jsonPath("$[*].after", contains(2, 0)))
				.andExpect(jsonPath("$[0].changedAt").isNotEmpty());
	}

	@Test
	void 기록이_없으면_빈_목록이고_너무_많으면_최근_것만_보낸다() throws Exception {
		mockMvc.perform(get(URL, courseId)).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));

		seatHistoryRepository.saveAll(IntStream.rangeClosed(1, 2001)
				.mapToObj(i -> new SeatHistory(courseId, i - 1, i, now.minus(Duration.ofMinutes(2002 - i)))).toList());

		mockMvc.perform(get(URL, courseId))
				.andExpect(jsonPath("$", hasSize(2000)))
				.andExpect(jsonPath("$[0].after").value(2))
				.andExpect(jsonPath("$[1999].after").value(2001));
	}

	@Test
	void 가짜_기록은_앞뒤_숫자가_이어지고_지금_여석으로_끝난다() {
		for (long seed = 0; seed < 50; seed++) {
			List<SeatHistory> histories = FakeSeatHistory.create(courseId, (int) (seed % 4), now, seed);

			assertThat(histories.getLast().getSeatsAfter()).isEqualTo((int) (seed % 4));
			assertThat(histories).allSatisfy(h -> assertThat(h.getSeatsBefore()).isNotEqualTo(h.getSeatsAfter()));
			for (int i = 1; i < histories.size(); i++) {
				assertThat(histories.get(i).getSeatsBefore()).isEqualTo(histories.get(i - 1).getSeatsAfter());
				assertThat(histories.get(i).getChangedAt()).isAfter(histories.get(i - 1).getChangedAt());
			}
		}
	}

	private void save(Long id, int before, int after, Duration ago) {
		seatHistoryRepository.save(new SeatHistory(id, before, after, now.minus(ago)));
	}
}
