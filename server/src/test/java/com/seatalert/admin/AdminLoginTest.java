package com.seatalert.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Base64;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.push.AlertSwitchRepository;

import jakarta.servlet.http.Cookie;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminLoginTest {

	private static final String KEY = "test-admin-key-for-tests";
	private static final String COOKIE = AdminSessionController.COOKIE;

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JsonMapper jsonMapper;

	@Autowired
	private AdminKey adminKey;

	@Autowired
	private AccessTokens accessTokens;

	@Autowired
	private AdminSessionRepository sessionRepository;

	@Autowired
	private AdminAlertController adminAlertController;

	@Autowired
	private AdminStatusController adminStatusController;

	@Autowired
	private AlertSwitchRepository alertSwitchRepository;

	@Test
	void 로그인하면_출입증으로_관리자_기능을_쓴다() throws Exception {
		String accessToken = readAccessToken(login(KEY).andExpect(status().isOk()));

		getWith(accessToken, "/api/admin/alerts").andExpect(status().isOk());
		getWith(accessToken, "/api/admin/status").andExpect(status().isOk());
	}

	@ParameterizedTest
	@ValueSource(strings = { "", "wrong", "test-admin-key-for-test", "test-admin-key-for-tests2",
			"TEST-ADMIN-KEY-FOR-TESTS", "관리자 열쇠" })
	void 열쇠가_틀리면_로그인할_수_없다(String wrongKey) throws Exception {
		login(wrongKey).andExpect(status().isUnauthorized()).andExpect(cookie().doesNotExist(COOKIE));

		assertThat(sessionRepository.count()).isZero();
	}

	@Test
	void 열쇠를_안_보내면_로그인할_수_없다() throws Exception {
		mockMvc.perform(post("/api/admin/session").contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void 로그인하지_않으면_보지도_바꾸지도_못한다() throws Exception {
		mockMvc.perform(get("/api/admin/alerts")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/admin/status")).andExpect(status().isUnauthorized());
		mockMvc.perform(put("/api/admin/alerts").contentType(MediaType.APPLICATION_JSON).content("{\"stopped\": true}"))
				.andExpect(status().isUnauthorized());
		// 예전 방식으로 열쇠를 바로 보내도 안 된다.
		mockMvc.perform(get("/api/admin/alerts").header("X-Admin-Key", KEY)).andExpect(status().isUnauthorized());

		assertThat(alertSwitchRepository.get().isStopped()).isFalse();
	}

	@Test
	void 쿠키만으로는_관리자_기능을_못_쓴다() throws Exception {
		Cookie browser = readCookie(login(KEY));

		mockMvc.perform(get("/api/admin/alerts").cookie(browser)).andExpect(status().isUnauthorized());
	}

	@Test
	void 지났거나_고쳤거나_남이_만든_출입증은_안_통한다() throws Exception {
		String expired = accessTokens.create(Instant.now().minus(AccessTokens.LIFETIME).minusSeconds(1));
		String fromOtherServer = new AccessTokens().create(Instant.now());
		String[] parts = accessTokens.create(Instant.now()).split("\\.");
		String unsigned = encode("{\"alg\":\"none\"}") + "." + parts[1] + ".";
		String longer = parts[0] + "." + encode("{\"sub\":\"admin\",\"exp\":9999999999}") + "." + parts[2];

		for (String token : new String[] { expired, fromOtherServer, unsigned, longer, "", "abc" }) {
			getWith(token, "/api/admin/alerts").andExpect(status().isUnauthorized());
		}
	}

	// 주소로 막는 것과 따로, @AdminOnly만으로도 막히는지 본다.
	@Test
	void 주소를_거치지_않아도_관리자가_아니면_막는다() {
		assertThatThrownBy(() -> adminAlertController.get()).isInstanceOf(AuthenticationException.class);
		assertThatThrownBy(() -> adminStatusController.get()).isInstanceOf(AuthenticationException.class);
	}

	@Test
	void 쿠키가_있으면_열쇠_없이_출입증을_새로_받는다() throws Exception {
		Cookie browser = readCookie(login(KEY));

		String accessToken = readAccessToken(refresh(browser).andExpect(status().isOk()));
		getWith(accessToken, "/api/admin/alerts").andExpect(status().isOk());
	}

	@Test
	void 쿠키가_없거나_모르는_값이거나_2주가_지났으면_다시_로그인해야_한다() throws Exception {
		sessionRepository.save(new AdminSession(adminKey.hash("old"), Instant.now().minusSeconds(1)));

		mockMvc.perform(post("/api/admin/session/refresh")).andExpect(status().isUnauthorized());
		refresh(new Cookie(COOKIE, "unknown")).andExpect(status().isUnauthorized());
		refresh(new Cookie(COOKIE, "old")).andExpect(status().isUnauthorized());

		login(KEY);
		assertThat(sessionRepository.count()).isEqualTo(1); // 지난 로그인은 새로 로그인할 때 치운다
	}

	@Test
	void 로그아웃하면_그_브라우저만_풀린다() throws Exception {
		Cookie laptop = readCookie(login(KEY));
		Cookie phone = readCookie(login(KEY));

		mockMvc.perform(delete("/api/admin/session").cookie(laptop))
				.andExpect(status().isNoContent())
				.andExpect(cookie().maxAge(COOKIE, 0));

		refresh(laptop).andExpect(status().isUnauthorized());
		refresh(phone).andExpect(status().isOk());
	}

	@Test
	void 쿠키는_화면_코드와_다른_사이트가_못_쓰게_하고_https에서는_https로만_보낸다() throws Exception {
		login(KEY).andExpect(header().string("Set-Cookie", allOf(containsString("HttpOnly"),
				containsString("SameSite=Strict"), containsString("Path=/api/admin/session"), not(containsString("Secure")))));

		mockMvc.perform(post("/api/admin/session").secure(true).contentType(MediaType.APPLICATION_JSON)
				.content("{\"key\": \"" + KEY + "\"}"))
				.andExpect(header().string("Set-Cookie", containsString("Secure")));
	}

	@Test
	void DB에는_쿠키_값을_그대로_두지_않고_열쇠를_바꾸면_전에_한_로그인이_풀린다() throws Exception {
		String token = readCookie(login(KEY)).getValue();
		AdminKey changedKey = new AdminKey("another-admin-key-for-tests");

		assertThat(sessionRepository.existsByTokenHashAndExpiresAtAfter(token, Instant.now())).isFalse();
		assertThat(sessionRepository.existsByTokenHashAndExpiresAtAfter(adminKey.hash(token), Instant.now())).isTrue();
		assertThat(changedKey.hash(token)).isNotEqualTo(adminKey.hash(token));
	}

	@ParameterizedTest
	@ValueSource(strings = { "", " ", "short-key" })
	void 서버의_열쇠가_없거나_짧으면_아무도_못_들어온다(String badKey) {
		AdminKey noKey = new AdminKey(badKey);

		assertThatThrownBy(() -> noKey.check(badKey)).isInstanceOf(ResponseStatusException.class);
		assertThatThrownBy(() -> noKey.check("")).isInstanceOf(ResponseStatusException.class);
		assertThatThrownBy(() -> noKey.check(null)).isInstanceOf(ResponseStatusException.class);
		assertThatThrownBy(() -> noKey.hash("token")).isInstanceOf(ResponseStatusException.class);
	}

	@Test
	void 학생이_쓰는_주소는_로그인_없이_그대로_쓴다() throws Exception {
		mockMvc.perform(get("/api/courses")).andExpect(status().isOk());
		mockMvc.perform(put("/api/favorites/1")).andExpect(status().isNoContent());
	}

	private ResultActions login(String key) throws Exception {
		return mockMvc.perform(post("/api/admin/session").contentType(MediaType.APPLICATION_JSON)
				.content(jsonMapper.writeValueAsString(new AdminSessionController.LoginRequest(key))));
	}

	private ResultActions refresh(Cookie browser) throws Exception {
		return mockMvc.perform(post("/api/admin/session/refresh").cookie(browser));
	}

	private ResultActions getWith(String accessToken, String path) throws Exception {
		return mockMvc.perform(get(path).header("Authorization", "Bearer " + accessToken));
	}

	private static Cookie readCookie(ResultActions result) {
		return result.andReturn().getResponse().getCookie(COOKIE);
	}

	private String readAccessToken(ResultActions result) throws Exception {
		String json = result.andReturn().getResponse().getContentAsString();
		return jsonMapper.readTree(json).get("accessToken").asString();
	}

	private static String encode(String json) {
		return Base64.getUrlEncoder().withoutPadding().encodeToString(json.getBytes());
	}
}
