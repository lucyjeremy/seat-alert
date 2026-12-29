package com.seatalert.inquiry;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import com.zaxxer.hikari.HikariDataSource;

import jakarta.servlet.http.Cookie;

// DB 연결을 빌려 쓰고 꼭 돌려주는지 본다. 안 돌려주면 열 번 만에 연결이 바닥나서 서버 전체가 멈춘다.
// 다른 테스트처럼 @Transactional을 쓰면 연결 하나를 계속 같이 써서 이 문제가 안 보인다.
@SpringBootTest
@AutoConfigureMockMvc
class ConnectionLeakTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private HikariDataSource dataSource;

	private final Cookie phone = new Cookie("device", UUID.randomUUID().toString());

	@BeforeEach
	void setUp() throws Exception {
		mockMvc.perform(multipart("/api/inquiries").param("kind", "OTHER").param("content", "문의").cookie(phone))
				.andExpect(status().isCreated());
	}

	@AfterEach
	void tearDown() throws Exception {
		mockMvc.perform(delete("/api/device").cookie(phone)).andExpect(status().isNoContent());
	}

	@Test
	@WithMockUser(roles = "ADMIN")
	void 어느_주소를_불러도_빌린_연결을_모두_돌려준다() throws Exception {
		String[] paths = { "/api/courses", "/api/seats", "/api/courses/1/seat-history", "/api/favorites",
				"/api/favorites/1/count", "/api/alert-schedule", "/api/notices", "/api/inquiries",
				"/api/inquiries/1/photo", "/api/admin/status", "/api/admin/alerts", "/api/admin/inquiries",
				"/api/admin/notices" };
		for (String path : paths) {
			mockMvc.perform(get(path).cookie(phone));

			assertThat(dataSource.getHikariPoolMXBean().getActiveConnections()).as(path).isZero();
		}
	}
}
