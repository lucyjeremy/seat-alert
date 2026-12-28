package com.seatalert.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.push.AlertSwitchRepository;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminAlertTest {

	private static final String KEY = "test-admin-key";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private AlertSwitchRepository alertSwitchRepository;

	@Test
	void 멈추면_사용자_화면에도_멈췄다고_알려준다() throws Exception {
		mockMvc.perform(get("/api/alert-schedule")).andExpect(jsonPath("$.stopped").value(false));

		change(KEY, true).andExpect(status().isOk()).andExpect(jsonPath("$.stopped").value(true));
		mockMvc.perform(get("/api/alert-schedule")).andExpect(jsonPath("$.stopped").value(true));

		change(KEY, false).andExpect(status().isOk());
		mockMvc.perform(get("/api/alert-schedule")).andExpect(jsonPath("$.stopped").value(false));
	}

	@ParameterizedTest
	@ValueSource(strings = { "", "wrong", "test-admin-ke", "test-admin-key2", "TEST-ADMIN-KEY" })
	void 열쇠가_틀리면_보지도_바꾸지도_못한다(String wrongKey) throws Exception {
		mockMvc.perform(get("/api/admin/alerts").header("X-Admin-Key", wrongKey)).andExpect(status().isUnauthorized());
		change(wrongKey, true).andExpect(status().isUnauthorized());

		assertThat(alertSwitchRepository.get().isStopped()).isFalse();
	}

	@Test
	void 열쇠_없이는_못_쓴다() throws Exception {
		mockMvc.perform(get("/api/admin/alerts")).andExpect(status().isUnauthorized());
	}

	@Test
	void 서버에_열쇠를_정하지_않았으면_빈_열쇠로도_못_들어온다() {
		AdminKey noKey = new AdminKey(" ");

		assertThatThrownBy(() -> noKey.check("")).isInstanceOf(ResponseStatusException.class);
		assertThatThrownBy(() -> noKey.check(null)).isInstanceOf(ResponseStatusException.class);
	}

	@Test
	void 이미_멈춘_것을_또_멈춰도_처음_멈춘_시각이_남는다() throws Exception {
		change(KEY, true);
		Instant first = alertSwitchRepository.get().getChangedAt();
		change(KEY, true);

		assertThat(alertSwitchRepository.get().getChangedAt()).isEqualTo(first);
	}

	private ResultActions change(String key, boolean stopped) throws Exception {
		return mockMvc.perform(put("/api/admin/alerts").header("X-Admin-Key", key)
				.contentType(MediaType.APPLICATION_JSON).content("{\"stopped\": " + stopped + "}"));
	}
}
