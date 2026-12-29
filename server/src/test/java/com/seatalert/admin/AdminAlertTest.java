package com.seatalert.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.push.AlertSwitchRepository;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminAlertTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private AccessTokens accessTokens;

	@Autowired
	private AlertSwitchRepository alertSwitchRepository;

	@Test
	void 멈추면_사용자_화면에도_멈췄다고_알려준다() throws Exception {
		mockMvc.perform(get("/api/alert-schedule")).andExpect(jsonPath("$.stopped").value(false));

		change("true").andExpect(status().isOk()).andExpect(jsonPath("$.stopped").value(true));
		mockMvc.perform(get("/api/alert-schedule")).andExpect(jsonPath("$.stopped").value(true));

		change("false").andExpect(status().isOk());
		mockMvc.perform(get("/api/alert-schedule")).andExpect(jsonPath("$.stopped").value(false));
	}

	@Test
	void 이미_멈춘_것을_또_멈춰도_처음_멈춘_시각이_남는다() throws Exception {
		change("true");
		Instant first = alertSwitchRepository.get().getChangedAt();
		change("true");

		assertThat(alertSwitchRepository.get().getChangedAt()).isEqualTo(first);
	}

	@Test
	void 멈출지_켤지_안_적으면_바꾸지_않는다() throws Exception {
		change("null").andExpect(status().isBadRequest());

		assertThat(alertSwitchRepository.get().isStopped()).isFalse();
	}

	private ResultActions change(String stopped) throws Exception {
		return mockMvc.perform(put("/api/admin/alerts")
				.header("Authorization", "Bearer " + accessTokens.create(Instant.now()))
				.contentType(MediaType.APPLICATION_JSON).content("{\"stopped\": " + stopped + "}"));
	}
}
