package com.seatalert.favorite;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;
import com.seatalert.device.DeviceRepository;

import jakarta.servlet.http.Cookie;

@SpringBootTest
@AutoConfigureMockMvc
class FavoriteApiTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private CourseRepository courseRepository;

	@Autowired
	private DeviceRepository deviceRepository;

	@Autowired
	private FavoriteRepository favoriteRepository;

	private List<Long> courseIds;
	private Cookie myPhone;
	private Cookie otherPhone;

	@BeforeEach
	void setUp() {
		courseIds = courseRepository.findAll().stream().map(Course::getId).toList();
		// 시험마다 새 기기를 써서 앞 시험의 찜과 섞이지 않는다.
		myPhone = new Cookie("device", UUID.randomUUID().toString());
		otherPhone = new Cookie("device", UUID.randomUUID().toString());
	}

	// 시험에 쓴 찜과 기기를 지워서 다른 테스트에 남지 않게 한다.
	@AfterEach
	void tearDown() {
		favoriteRepository.deleteAllInBatch();
		deviceRepository.deleteAllInBatch();
	}

	@Test
	void 처음_온_기기는_번호를_받고_찜은_비어_있다() throws Exception {
		long devicesBefore = deviceRepository.count();

		mockMvc.perform(get("/api/favorites"))
				.andExpect(status().isOk())
				.andExpect(cookie().exists("device"))
				.andExpect(cookie().httpOnly("device", true))
				.andExpect(jsonPath("$", hasSize(0)));

		assertThat(deviceRepository.count()).isEqualTo(devicesBefore);
	}

	@Test
	void 번호_모양이_아닌_쿠키는_새_번호로_바꿔준다() throws Exception {
		mockMvc.perform(get("/api/favorites").cookie(new Cookie("device", "abc")))
				.andExpect(status().isOk())
				.andExpect(cookie().exists("device"));
	}

	@Test
	void 두_번_찜해도_한_번만_저장된다() throws Exception {
		add(myPhone, courseIds.get(0));
		add(myPhone, courseIds.get(0));

		expectFavorites(myPhone, courseIds.get(0));
	}

	@Test
	void 다른_기기의_찜은_보이지도_지워지지도_않는다() throws Exception {
		add(myPhone, courseIds.get(0));
		add(otherPhone, courseIds.get(0));
		add(otherPhone, courseIds.get(1));

		mockMvc.perform(delete("/api/favorites/{id}", courseIds.get(0)).cookie(myPhone))
				.andExpect(status().isNoContent());

		expectFavorites(myPhone);
		expectFavorites(otherPhone, courseIds.get(0), courseIds.get(1));
	}

	@Test
	void 과목마다_찜한_기기_수를_센다() throws Exception {
		add(myPhone, courseIds.get(0));
		add(otherPhone, courseIds.get(0));
		add(otherPhone, courseIds.get(1));

		mockMvc.perform(get("/api/favorites/{id}/count", courseIds.get(0))).andExpect(content().string("2"));
		mockMvc.perform(get("/api/favorites/{id}/count", courseIds.get(1))).andExpect(content().string("1"));
		mockMvc.perform(get("/api/favorites/{id}/count", courseIds.get(2))).andExpect(content().string("0"));
	}

	@Test
	void 없는_과목은_찜할_수_없고_기기도_남지_않는다() throws Exception {
		mockMvc.perform(put("/api/favorites/{id}", 999_999).cookie(myPhone)).andExpect(status().isNotFound());

		assertThat(deviceRepository.findByToken(myPhone.getValue())).isEmpty();
	}

	@Test
	void 처음_온_기기가_여러_과목을_동시에_찜해도_모두_저장된다() throws Exception {
		List<Long> targets = courseIds.subList(0, 8);
		List<Callable<Integer>> requests = targets.stream()
				.<Callable<Integer>>map(id -> () -> mockMvc.perform(put("/api/favorites/{id}", id).cookie(myPhone))
						.andReturn().getResponse().getStatus())
				.toList();

		try (var executor = Executors.newFixedThreadPool(targets.size())) {
			for (Future<Integer> result : executor.invokeAll(requests)) {
				assertThat(result.get()).isEqualTo(204);
			}
		}

		expectFavorites(myPhone, targets.toArray(Long[]::new));
	}

	private void add(Cookie phone, Long courseId) throws Exception {
		mockMvc.perform(put("/api/favorites/{id}", courseId).cookie(phone)).andExpect(status().isNoContent());
	}

	private void expectFavorites(Cookie phone, Long... expected) throws Exception {
		String body = mockMvc.perform(get("/api/favorites").cookie(phone)).andReturn().getResponse().getContentAsString();
		assertThat(body).isEqualTo(List.of(expected).toString().replace(" ", ""));
	}
}
