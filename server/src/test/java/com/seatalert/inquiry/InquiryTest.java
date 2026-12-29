package com.seatalert.inquiry;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.course.CourseRepository;
import com.seatalert.favorite.FavoriteService;

import jakarta.persistence.EntityManager;
import jakarta.servlet.http.Cookie;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class InquiryTest {

	private static final byte[] JPEG = { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3 };

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JsonMapper jsonMapper;

	@Autowired
	private JdbcClient jdbcClient;

	@Autowired
	private EntityManager entityManager;

	@Autowired
	private CourseRepository courseRepository;

	@Autowired
	private FavoriteService favoriteService;

	private final Cookie myPhone = new Cookie("device", UUID.randomUUID().toString());
	private final Cookie otherPhone = new Cookie("device", UUID.randomUUID().toString());
	private Long courseId;
	private String adminToken;

	@BeforeEach
	void setUp() throws Exception {
		courseId = courseRepository.findAll().getFirst().getId();
		String json = mockMvc.perform(post("/api/admin/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"key\": \"test-admin-key-for-tests\"}")).andReturn().getResponse().getContentAsString();
		adminToken = jsonMapper.readTree(json).get("accessToken").asString();
	}

	@Test
	void 내가_쓴_문의와_사진은_나만_본다() throws Exception {
		send(myPhone, "NO_ALERT", "  알림이 안 왔어요  ", JPEG).andExpect(status().isCreated());
		long id = readMine(myPhone).get(0).get("id").asLong();

		mockMvc.perform(get("/api/inquiries").cookie(myPhone))
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].kind").value("NO_ALERT"))
				.andExpect(jsonPath("$[0].content").value("알림이 안 왔어요"))
				.andExpect(jsonPath("$[0].hasPhoto").value(true))
				.andExpect(jsonPath("$[0].answer").isEmpty())
				.andExpect(header().string("Cache-Control", containsString("no-store")));
		mockMvc.perform(get("/api/inquiries/{id}/photo", id).cookie(myPhone))
				.andExpect(status().isOk())
				.andExpect(content().contentType(MediaType.IMAGE_JPEG))
				.andExpect(content().bytes(JPEG))
				.andExpect(header().string("X-Content-Type-Options", "nosniff"));

		assertThat(readMine(otherPhone)).isEmpty();
		mockMvc.perform(get("/api/inquiries/{id}/photo", id).cookie(otherPhone)).andExpect(status().isNotFound());
		mockMvc.perform(get("/api/inquiries/{id}/photo", id)).andExpect(status().isNotFound());
	}

	@Test
	void 관리자가_답변하면_쓴_사람에게_보인다() throws Exception {
		favoriteService.add(myPhone.getValue(), courseId);
		send(myPhone, "WRONG_ALERT", "자리가 없는데 알림이 왔어요", null);
		long id = readMine(myPhone).get(0).get("id").asLong();

		asAdmin(get("/api/admin/inquiries")).andExpect(status().isOk())
				.andExpect(jsonPath("$.waiting").value(1))
				.andExpect(jsonPath("$.inquiries[0].hasPhoto").value(false))
				.andExpect(jsonPath("$.inquiries[0].browser").value("시험 브라우저"))
				.andExpect(jsonPath("$.inquiries[0].alertsOn").value(false))
				.andExpect(jsonPath("$.inquiries[0].favorites").value(1));

		answer(id, "확인했어요. 고칠게요.").andExpect(status().isOk())
				.andExpect(jsonPath("$.notified").value(false)); // 알림을 안 켠 기기
		mockMvc.perform(get("/api/inquiries").cookie(myPhone))
				.andExpect(jsonPath("$[0].answer").value("확인했어요. 고칠게요."))
				.andExpect(jsonPath("$[0].answeredAt").isNotEmpty());
		asAdmin(get("/api/admin/inquiries")).andExpect(jsonPath("$.waiting").value(0));

		answer(id, " ").andExpect(status().isBadRequest());
		answer(999_999, "없는 문의").andExpect(status().isNotFound());
	}

	@Test
	void 관리자가_아니면_남의_문의를_못_본다() throws Exception {
		send(myPhone, "OTHER", "안녕하세요", JPEG);
		long id = readMine(myPhone).get(0).get("id").asLong();

		mockMvc.perform(get("/api/admin/inquiries").cookie(myPhone)).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/admin/inquiries/{id}/photo", id).cookie(myPhone)).andExpect(status().isUnauthorized());
		mockMvc.perform(put("/api/admin/inquiries/{id}/answer", id).cookie(myPhone)
				.contentType(MediaType.APPLICATION_JSON).content("{\"answer\": \"가짜 답변\"}"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(put("/api/admin/inquiries/alerts-me").cookie(myPhone)).andExpect(status().isUnauthorized());
	}

	@ParameterizedTest
	@ValueSource(strings = { "", "   " })
	void 빈_문의는_받지_않는다(String empty) throws Exception {
		send(myPhone, "OTHER", empty, null).andExpect(status().isBadRequest());
	}

	@Test
	void 너무_길거나_종류가_이상하거나_사진이_아니면_받지_않는다() throws Exception {
		send(myPhone, "OTHER", "가".repeat(1000), null).andExpect(status().isCreated());
		send(myPhone, "OTHER", "가".repeat(1001), null).andExpect(status().isBadRequest());
		send(myPhone, "HACK", "종류가 이상함", null).andExpect(status().isBadRequest());
		// 이름과 종류는 사진이라고 속였지만 내용은 웹 페이지인 파일
		send(myPhone, "OTHER", "가짜 사진", "<script>alert(1)</script>".getBytes()).andExpect(status().isBadRequest());

		assertThat(readMine(myPhone)).hasSize(1);
	}

	@Test
	void 브라우저가_줄바꿈을_두_글자로_바꿔_보내도_화면에서_센_글자_수로_본다() throws Exception {
		String asTyped = "가\n".repeat(500).strip(); // 화면에서는 999자
		send(myPhone, "OTHER", asTyped.replace("\n", "\r\n"), null).andExpect(status().isCreated());

		assertThat(readMine(myPhone).get(0).get("content").asString()).isEqualTo(asTyped);
	}

	@Test
	void 관리자는_답변하지_않은_문의를_오래된_것부터_먼저_본다() throws Exception {
		for (String text : new String[] { "첫째", "둘째", "셋째" }) {
			send(myPhone, "OTHER", text, null);
		}
		answer(readMine(myPhone).get(2).get("id").asLong(), "첫째에 답변"); // 내 목록은 새것부터라 맨 뒤가 첫째다

		asAdmin(get("/api/admin/inquiries")).andExpect(jsonPath("$.inquiries[0].content").value("둘째"))
				.andExpect(jsonPath("$.inquiries[1].content").value("셋째"))
				.andExpect(jsonPath("$.inquiries[2].content").value("첫째"));
	}

	@Test
	void 한_기기는_하루에_다섯_개까지만_보낼_수_있다() throws Exception {
		for (int i = 0; i < InquiryService.MAX_PER_DEVICE; i++) {
			send(myPhone, "OTHER", "문의 " + i, null).andExpect(status().isCreated());
		}

		send(myPhone, "OTHER", "하나 더", null).andExpect(status().isTooManyRequests());
		send(otherPhone, "OTHER", "다른 사람", null).andExpect(status().isCreated());
	}

	@Test
	void 새_문의_알림을_받을_기기를_켜고_끈다() throws Exception {
		asAdmin(put("/api/admin/inquiries/alerts-me").cookie(myPhone)).andExpect(status().isNoContent());
		asAdmin(put("/api/admin/inquiries/alerts-me").cookie(myPhone)).andExpect(status().isNoContent());
		asAdmin(get("/api/admin/inquiries").cookie(myPhone)).andExpect(jsonPath("$.alertsMe").value(true));
		asAdmin(get("/api/admin/inquiries").cookie(otherPhone)).andExpect(jsonPath("$.alertsMe").value(false));

		asAdmin(delete("/api/admin/inquiries/alerts-me").cookie(myPhone)).andExpect(status().isNoContent());
		asAdmin(get("/api/admin/inquiries").cookie(myPhone)).andExpect(jsonPath("$.alertsMe").value(false));
	}

	@Test
	void 내_정보를_지우면_내_것만_모두_사라진다() throws Exception {
		for (Cookie phone : new Cookie[] { myPhone, otherPhone }) {
			favoriteService.add(phone.getValue(), courseId);
			send(phone, "OTHER", "문의", JPEG);
			mockMvc.perform(put("/api/alert-schedule/grade").cookie(phone).contentType(MediaType.APPLICATION_JSON)
					.content("{\"grade\": 3}")).andExpect(status().isNoContent());
		}
		entityManager.flush();
		entityManager.clear();

		mockMvc.perform(delete("/api/device").cookie(myPhone))
				.andExpect(status().isNoContent())
				.andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));

		for (String table : new String[] { "device", "favorite", "inquiry", "inquiry_photo" }) {
			assertThat(jdbcClient.sql("select count(*) from " + table).query(Long.class).single()).as(table).isEqualTo(1);
		}
		mockMvc.perform(get("/api/favorites").cookie(otherPhone)).andExpect(jsonPath("$[0]").value(courseId));
		mockMvc.perform(delete("/api/device")).andExpect(status().isNoContent()); // 저장한 게 없어도 괜찮다
	}

	private ResultActions send(Cookie phone, String kind, String text, byte[] photo) throws Exception {
		var request = multipart("/api/inquiries");
		if (photo != null) {
			request.file(new MockMultipartFile("photo", "photo.jpg", "image/jpeg", photo));
		}
		return mockMvc.perform(request.param("kind", kind).param("content", text).header("User-Agent", "시험 브라우저")
				.cookie(phone));
	}

	private JsonNode readMine(Cookie phone) throws Exception {
		return jsonMapper.readTree(mockMvc.perform(get("/api/inquiries").cookie(phone)).andReturn().getResponse()
				.getContentAsByteArray());
	}

	private ResultActions answer(long id, String text) throws Exception {
		return asAdmin(put("/api/admin/inquiries/{id}/answer", id).contentType(MediaType.APPLICATION_JSON)
				.content("{\"answer\": \"" + text + "\"}"));
	}

	private ResultActions asAdmin(MockHttpServletRequestBuilder request) throws Exception {
		return mockMvc.perform(request.header("Authorization", "Bearer " + adminToken));
	}
}
