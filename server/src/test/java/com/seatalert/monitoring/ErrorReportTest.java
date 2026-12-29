package com.seatalert.monitoring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.zip.GZIPInputStream;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.sun.net.httpserver.HttpServer;

import io.sentry.Sentry;
import jakarta.servlet.http.Cookie;

// 진짜 Sentry 대신 이 컴퓨터에 가짜를 켜서, 실제로 나가는 내용을 그대로 받아 본다.
@SpringBootTest
@AutoConfigureMockMvc
@Import(ErrorReportTest.BrokenController.class)
class ErrorReportTest {

	private static final String TOKEN = "0f8fad5b-d9cb-469f-a165-70867728950e";
	private static final String PUSH_URL = "https://fcm.googleapis.com/fcm/send/abc:SECRET";
	private static final Logger log = LoggerFactory.getLogger(ErrorReportTest.class);

	private static final List<String> received = new CopyOnWriteArrayList<>();
	private static final HttpServer fakeSentry = startFakeSentry();

	@RestController
	static class BrokenController {

		@GetMapping("/test/broken")
		void broken() {
			throw new IllegalStateException("Duplicate entry '" + TOKEN + "', " + PUSH_URL);
		}

		@GetMapping("/test/not-found")
		void notFound() {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "없는 과목이에요");
		}
	}

	@Autowired
	private MockMvc mockMvc;

	@DynamicPropertySource
	static void useFakeSentry(DynamicPropertyRegistry registry) {
		registry.add("sentry.dsn", () -> "http://public@127.0.0.1:" + fakeSentry.getAddress().getPort() + "/1");
	}

	@BeforeEach
	void setUp() {
		received.clear();
	}

	// 다른 테스트의 오류까지 가짜 Sentry로 오지 않게 끈다.
	@AfterAll
	static void tearDown() {
		Sentry.close();
		fakeSentry.stop(0);
	}

	@Test
	void 처리하지_못한_오류를_보내되_누구인지_알_수_있는_것은_뺀다() {
		assertThatThrownBy(() -> mockMvc.perform(get("/test/broken?q=비밀검색어")
				.cookie(new Cookie("device", TOKEN), new Cookie("admin_refresh", "REFRESH"))
				.header("Authorization", "Bearer ACCESS")
				.header("X-Forwarded-For", "203.0.113.7"))).hasRootCauseInstanceOf(IllegalStateException.class);

		String report = readReports();
		assertThat(report).contains("IllegalStateException", "/test/broken", "(기기 번호)", "https://fcm.googleapis.com/(가림)");
		assertThat(report).doesNotContain(TOKEN, "SECRET", "REFRESH", "ACCESS", "203.0.113.7", "비밀검색어", "%EB%B9%84",
				"\"cookies\"", "\"headers\"", "\"ip_address\"", "\"breadcrumbs\"");
	}

	@Test
	void 기록에_남긴_오류도_보내고_경고는_안_보낸다() {
		log.warn("그냥 경고");
		log.error("알림 {}개를 보내지 못했어요: {}", 3, PUSH_URL);

		String report = readReports();
		assertThat(report).contains("개를 보내지 못했어요").doesNotContain("그냥 경고", "SECRET");
	}

	@Test
	void 없는_과목처럼_당연한_답은_오류로_보내지_않는다() throws Exception {
		mockMvc.perform(get("/test/not-found")).andExpect(status().isNotFound());

		assertThat(readReports()).isEmpty();
	}

	@Test
	void 한_시간에_정한_개수까지만_보낸다() {
		ErrorReportFilter filter = new ErrorReportFilter();
		Instant now = Instant.parse("2026-12-30T01:00:00Z");

		for (int i = 0; i < ErrorReportFilter.MAX_PER_HOUR; i++) {
			assertThat(filter.takeTurn(now)).isTrue();
		}
		assertThat(filter.takeTurn(now.plusSeconds(3599))).isFalse();
		assertThat(filter.takeTurn(now.plusSeconds(3600))).isTrue();
	}

	private static String readReports() {
		Sentry.flush(5000);
		return String.join("\n", received);
	}

	private static HttpServer startFakeSentry() {
		try {
			HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
			server.createContext("/", exchange -> {
				boolean zipped = "gzip".equals(exchange.getRequestHeaders().getFirst("Content-Encoding"));
				var body = zipped ? new GZIPInputStream(exchange.getRequestBody()) : exchange.getRequestBody();
				received.add(new String(body.readAllBytes(), StandardCharsets.UTF_8));
				exchange.sendResponseHeaders(200, 2);
				exchange.getResponseBody().write("{}".getBytes());
				exchange.close();
			});
			server.start();
			return server;
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
