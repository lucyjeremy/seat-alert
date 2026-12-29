package com.seatalert.notice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class NoticeTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JsonMapper jsonMapper;

	@Autowired
	private NoticeRepository noticeRepository;

	@Test
	@WithMockUser(roles = "ADMIN")
	void 쓰고_고치고_지우면_학생_화면에도_그대로_나온다() throws Exception {
		send(post("/api/admin/notices"), "첫 공지", "<p>안녕하세요</p>").andExpect(status().isCreated());
		send(post("/api/admin/notices"), " 둘째 공지 ", "<p>반가워요</p>").andExpect(status().isCreated());

		mockMvc.perform(get("/api/notices"))
				.andExpect(status().isOk())
				.andExpect(header().string("CDN-Cache-Control", "max-age=60"))
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].title").value("둘째 공지"))
				.andExpect(jsonPath("$[1].content").value("<p>안녕하세요</p>"));

		Long id = noticeRepository.findAllByOrderByIdDesc(NoticeController.MAX).getFirst().getId();
		send(put("/api/admin/notices/{id}", id), "고친 공지", "<p>고침</p>").andExpect(status().isOk());
		mockMvc.perform(get("/api/admin/notices")).andExpect(jsonPath("$[0].title").value("고친 공지"));

		mockMvc.perform(delete("/api/admin/notices/{id}", id)).andExpect(status().isNoContent());
		mockMvc.perform(get("/api/notices")).andExpect(jsonPath("$.length()").value(1));
		send(put("/api/admin/notices/{id}", id), "없는 공지", "<p>-</p>").andExpect(status().isNotFound());
	}

	@Test
	@WithMockUser(roles = "ADMIN")
	void 비었거나_너무_긴_공지는_받지_않는다() throws Exception {
		send(post("/api/admin/notices"), " ", "<p>내용</p>").andExpect(status().isBadRequest());
		send(post("/api/admin/notices"), "제목", "").andExpect(status().isBadRequest());
		send(post("/api/admin/notices"), "가".repeat(101), "<p>내용</p>").andExpect(status().isBadRequest());
		send(post("/api/admin/notices"), "제목", "가".repeat(20_001)).andExpect(status().isBadRequest());
		// 받을 수 있는 가장 긴 공지는 DB에도 들어가야 한다.
		send(post("/api/admin/notices"), "가".repeat(100), "가".repeat(20_000)).andExpect(status().isCreated());

		assertThat(noticeRepository.count()).isEqualTo(1);
	}

	@Test
	void 관리자가_아니면_쓸_수_없다() throws Exception {
		send(post("/api/admin/notices"), "가짜 공지", "<p>-</p>").andExpect(status().isUnauthorized());
		mockMvc.perform(delete("/api/admin/notices/1")).andExpect(status().isUnauthorized());

		assertThat(noticeRepository.count()).isZero();
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String title, String content) throws Exception {
		return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON)
				.content(jsonMapper.writeValueAsString(Map.of("title", title, "content", content))));
	}
}
