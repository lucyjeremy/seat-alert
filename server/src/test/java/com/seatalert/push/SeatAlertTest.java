package com.seatalert.push;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;
import com.seatalert.favorite.FavoriteRepository;
import com.seatalert.favorite.FavoriteService;
import com.seatalert.push.PushSender.Result;
import com.seatalert.registration.RegistrationPeriodRepository;
import com.seatalert.seat.SeatChange;
import com.seatalert.stats.DailyStatRepository;

import jakarta.servlet.http.Cookie;
import tools.jackson.databind.json.JsonMapper;

// 진짜 알림은 보내지 않고, 누구에게 무엇을 보내려고 했는지만 적어두고 확인한다.
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SeatAlertTest {

	private static final String PUSH = "https://fcm.googleapis.com/fcm/send/";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private CourseRepository courseRepository;

	@Autowired
	private FavoriteService favoriteService;

	@Autowired
	private PushSubscriptionRepository subscriptionRepository;

	@Autowired
	private RegistrationPeriodRepository periodRepository;

	@Autowired
	private AlertSwitchRepository alertSwitchRepository;

	@Autowired
	private FavoriteRepository favoriteRepository;

	@Autowired
	private DailyStatRepository dailyStatRepository;

	@Autowired
	private JsonMapper jsonMapper;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	// 누구에게 보낼지 정하고, 뒤에 맡기지 않고 바로 보낸다. 테스트가 끝나면 되돌릴 데이터는 다른 스레드에서 안 보이기 때문이다.
	private interface Alerter {

		AlertResult alert(List<SeatChange> openings, Map<Long, Integer> seats);

		default AlertResult alert(List<SeatChange> openings) {
			return alert(openings, openings.stream().collect(Collectors.toMap(SeatChange::courseId, SeatChange::after)));
		}
	}

	private final List<String> sentTo = new CopyOnWriteArrayList<>();
	private final List<String> sentJson = new CopyOnWriteArrayList<>();
	private final Map<String, Result> results = new HashMap<>(); // 적지 않은 주소는 SENT

	private Alerter alerter;
	private SeatAlerter sender;
	private Course course;
	private final String myPhone = UUID.randomUUID().toString();
	private final String otherPhone = UUID.randomUUID().toString();

	@BeforeEach
	void setUp() {
		course = courseRepository.findAll().getFirst();
		sender = new SeatAlerter(null, subscriptionRepository, dailyStatRepository, this::fakeSend);
		alerter = alerterAt("2026-08-20T10:00"); // 모든 학년이 신청하는 날
	}

	// 지금이 now인 것처럼 알림을 보낸다.
	private Alerter alerterAt(String now) {
		ZoneId korea = ZoneId.of("Asia/Seoul");
		Clock clock = Clock.fixed(LocalDateTime.parse(now).atZone(korea).toInstant(), korea);
		AlertPlanner planner = new AlertPlanner(subscriptionRepository, favoriteRepository, periodRepository,
				alertSwitchRepository, jsonMapper, clock);
		return (openings, seatsLeft) -> sender.sendAll(planner.plan(openings, seatsLeft));
	}

	private Result fakeSend(PushSubscription subscription, PushMessage message) {
		if (subscription.getEndpoint().endsWith("crash")) {
			throw new IllegalStateException("시험용 오류");
		}
		sentTo.add(subscription.getEndpoint());
		sentJson.add(message.json());
		return results.getOrDefault(subscription.getEndpoint(), Result.SENT);
	}

	@Test
	void 찜하고_알림도_켠_기기에만_보낸다() throws Exception {
		String favoriteOnly = UUID.randomUUID().toString();
		favoriteService.add(myPhone, course.getId());
		subscribe(myPhone, PUSH + "mine").andExpect(status().isNoContent());
		subscribe(otherPhone, PUSH + "other").andExpect(status().isNoContent());
		favoriteService.add(favoriteOnly, course.getId());

		assertThat(alerter.alert(List.of(opening()))).isEqualTo(new AlertResult(1, 0)); // 찜만 한 기기는 실패로도 세지 않는다

		assertThat(sentTo).containsExactly(PUSH + "mine");
		assertThat(sentJson.getFirst()).contains("자리가 났어요", course.getName(), course.getSection() + "분반", "여석 2",
				"\"/courses/" + course.getId() + "\"");
	}

	@Test
	void 없어진_주소는_지우고_잠깐_실패한_주소는_남긴다() throws Exception {
		turnOn(myPhone, "gone");
		turnOn(otherPhone, "busy");
		results.put(PUSH + "gone", Result.GONE);
		results.put(PUSH + "busy", Result.FAILED);

		AlertResult result = alerter.alert(List.of(opening()));

		assertThat(result).isEqualTo(new AlertResult(0, 1)); // 없어진 주소는 실패로 세지 않는다

		assertThat(subscriptionRepository.findAll()).extracting(PushSubscription::getEndpoint)
				.containsExactly(PUSH + "busy");
	}

	@Test
	void 한_기기에서_오류가_나도_다른_기기에는_보낸다() throws Exception {
		turnOn(myPhone, "crash");
		turnOn(otherPhone, "fine");

		assertThat(alerter.alert(List.of(opening()))).isEqualTo(new AlertResult(1, 1));

		assertThat(sentTo).containsExactly(PUSH + "fine");
	}

	@Test
	void 알림을_다시_켜면_새_주소로만_보낸다() throws Exception {
		turnOn(myPhone, "old");
		turnOn(myPhone, "new");

		alerter.alert(List.of(opening()));

		assertThat(sentTo).containsExactly(PUSH + "new");
	}

	@Test
	void 쿠키를_지워_기기_번호가_바뀌어도_같은_폰에_두_번_보내지_않는다() throws Exception {
		turnOn(myPhone, "same");
		turnOn(otherPhone, "same");

		alerter.alert(List.of(opening()));

		assertThat(sentTo).containsExactly(PUSH + "same");
	}

	@Test
	void 알림을_끄면_보내지_않는다() throws Exception {
		turnOn(myPhone, "mine");
		mockMvc.perform(delete("/api/push/subscription").cookie(new Cookie("device", myPhone)))
				.andExpect(status().isNoContent());

		alerter.alert(List.of(opening()));

		assertThat(sentTo).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = { "http://fcm.googleapis.com/a", "https://localhost/a", "https://example.com/a",
			"https://fcm.googleapis.com.example.com/a", "https://fcm.googleapis.com@example.com/a",
			"https://fcm.googleapis.com:8080/a", "이상한 주소" })
	void 알림_회사가_아닌_주소는_받지_않는다(String endpoint) throws Exception {
		subscribe(myPhone, endpoint).andExpect(status().isBadRequest());
	}

	// 메모의 '수강신청 규칙'을 그대로 옮긴 표. 학년이 비어 있으면 아직 고르지 않은 기기다.
	@ParameterizedTest(name = "{0}에 {1}학년에게 보낸다: {2} ({3})")
	@CsvSource({
			"2026-08-07T10:00, 3, false, 1차는 선착순이 아님",
			"2026-08-18T08:59, 3, false, 2차 첫날 시작 전",
			"2026-08-18T09:00, 3, true, 2차 첫날은 3학년과",
			"2026-08-18T09:00, 4, true, 4학년",
			"2026-08-18T10:00, 1, false, 첫날 1학년은 아님",
			"2026-08-18T10:00, 2, false, 첫날 2학년은 아님",
			"2026-08-18T10:00, , false, 학년을 모르면 안 보냄",
			"2026-08-18T16:59, 3, true, 첫날 끝나기 직전",
			"2026-08-18T17:00, 3, false, 첫날 끝남",
			"2026-08-19T10:00, 1, true, 둘째 날은 1학년과",
			"2026-08-19T10:00, 2, true, 2학년",
			"2026-08-19T10:00, 3, false, 둘째 날 3학년은 아님",
			"2026-08-20T10:00, 1, true, 셋째 날은 전체",
			"2026-08-20T10:00, 4, true, 셋째 날은 전체",
			"2026-08-20T10:00, , true, 전체인 날은 학년을 몰라도 보냄",
			"2026-08-21T10:00, 4, false, 2차와 3차 사이",
			"2026-09-01T07:59, 2, false, 3차 시작 전",
			"2026-09-01T08:00, 2, true, 3차 시작",
			"2026-09-05T03:00, 2, true, 3차는 밤에도 이어짐",
			"2026-09-07T16:59, 2, true, 3차 끝나기 직전",
			"2026-09-07T17:00, 2, false, 3차 끝남",
			"2026-09-08T11:00, 4, false, 4차는 정해진 사람만",
			"2026-12-28T10:00, 4, false, 학기가 끝난 뒤" })
	void 신청할_수_있는_날에만_보낸다(String now, Integer grade, boolean expected, String reason) throws Exception {
		turnOn(myPhone, "mine");
		if (grade != null) {
			changeGrade(myPhone, String.valueOf(grade)).andExpect(status().isNoContent());
		}

		int sent = alerterAt(now).alert(List.of(opening())).sent();

		assertThat(sent).isEqualTo(expected ? 1 : 0);
		assertThat(sentTo).hasSize(expected ? 1 : 0);
	}

	@Test
	void 스위치로_멈추면_아무에게도_안_보내고_다시_켜면_그_뒤에_난_자리만_보낸다() throws Exception {
		turnOn(myPhone, "mine");
		turnOn(otherPhone, "other");

		alertSwitchRepository.get().change(true, Instant.now());
		assertThat(alerter.alert(List.of(opening())).sent()).isZero();
		assertThat(sentTo).isEmpty();

		alertSwitchRepository.get().change(false, Instant.now());
		assertThat(alerter.alert(List.of()).sent()).isZero(); // 멈춘 동안 난 자리를 뒤늦게 보내지 않는다
		assertThat(alerter.alert(List.of(opening())).sent()).isEqualTo(2);
	}

	@Test
	void 신청_전에_난_자리는_신청이_시작될_때_남아_있으면_한_번만_알린다() throws Exception {
		turnOn(myPhone, "mine");
		changeGrade(myPhone, "3");
		favoriteService.add(otherPhone, course.getId()); // 찜만 하고 알림은 안 켠 기기
		changeGrade(otherPhone, "3");

		assertThat(alerterAt("2026-08-18T08:50").alert(List.of(opening())).sent()).isZero();
		assertThat(checkAt("2026-08-18T08:59", 2).sent()).isZero();
		assertThat(checkAt("2026-08-18T09:00", 1)).isEqualTo(new AlertResult(1, 0));
		assertThat(sentJson.getFirst()).contains("지금 신청할 수 있어요", course.getName(), "여석 1", "09:00 확인", "폐강, 탈락");

		assertThat(checkAt("2026-08-18T09:01", 1).sent()).isZero();
	}

	@Test
	void 조건이_있는_날에_알린_자리는_조건_없는_날에도_남아_있으면_한_번_더_알린다() throws Exception {
		turnOn(myPhone, "opened");
		changeGrade(myPhone, "3");
		turnOn(otherPhone, "waited");
		changeGrade(otherPhone, "1");

		// 3학년은 그날 난 자리로, 1학년은 기다리다가 처음 알림을 받는다.
		alerterAt("2026-08-18T10:00").alert(List.of(opening()));
		checkAt("2026-08-19T09:00", 2);
		assertThat(sentTo).containsExactly(PUSH + "opened", PUSH + "waited");
		assertThat(sentJson).allMatch(json -> json.contains("폐강, 탈락"));

		// 조건이 있는 날이 이어지는 동안과 그 밤에는 또 보내지 않는다.
		for (String now : List.of("2026-08-18T10:01", "2026-08-19T09:01", "2026-08-19T18:00", "2026-08-20T08:59")) {
			assertThat(checkAt(now, 2).sent()).isZero();
		}
		assertThat(checkAt("2026-08-20T09:00", 1)).isEqualTo(new AlertResult(2, 0));
		assertThat(sentJson.subList(2, 4))
				.allMatch(json -> json.contains("지금 신청할 수 있어요") && json.contains("여석 1") && !json.contains("폐강"));

		assertThat(checkAt("2026-08-20T09:01", 1).sent()).isZero();
		assertThat(checkAt("2026-09-01T08:00", 1).sent()).isZero();
	}

	@Test
	void 조건이_있는_날에_알린_자리가_다_찼거나_멈춘_동안이면_다시_알리지_않는다() throws Exception {
		turnOn(myPhone, "mine");
		changeGrade(myPhone, "3");

		alerterAt("2026-08-18T10:00").alert(List.of(opening()));
		assertThat(checkAt("2026-08-20T09:00", 0).sent()).isZero();
		assertThat(checkAt("2026-08-20T09:01", 2).sent()).isZero();

		alerterAt("2026-08-18T11:00").alert(List.of(opening()));
		alertSwitchRepository.get().change(true, Instant.now());
		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isZero();
		alertSwitchRepository.get().change(false, Instant.now());
		assertThat(checkAt("2026-08-20T09:01", 2).sent()).isZero();
	}

	@Test
	void 조건이_있는_날에_알린_뒤에_또_난_자리는_새로_난_자리로_알린다() throws Exception {
		turnOn(myPhone, "mine");
		changeGrade(myPhone, "3");
		addPeriod("2026-08-21T09:00", "2026-08-21T17:00", "졸업 예정자만 신청할 수 있어요");

		alerterAt("2026-08-18T10:00").alert(List.of(opening()));
		assertThat(alerterAt("2026-08-18T11:00").alert(List.of(opening())).sent()).isEqualTo(1);
		checkAt("2026-08-20T09:00", 0);

		// 신청 기간이 아닐 때 새로 난 자리는, 조건이 있는 날이라도 처음 오는 날에 알린다.
		alerterAt("2026-08-20T18:00").alert(List.of(opening()));
		assertThat(checkAt("2026-08-21T09:00", 2).sent()).isEqualTo(1);
		assertThat(sentJson.getLast()).contains("졸업 예정자만");
		assertThat(checkAt("2026-09-01T08:00", 2).sent()).isEqualTo(1);
	}

	@Test
	void 조건이_있는_기간과_없는_기간이_겹치면_조건_없이_한_번만_알린다() throws Exception {
		turnOn(myPhone, "mine");
		changeGrade(myPhone, "3");
		addPeriod("2026-08-18T09:30", "2026-08-18T17:00", null);

		assertThat(alerterAt("2026-08-18T10:00").alert(List.of(opening())).sent()).isEqualTo(1);
		assertThat(sentJson.getFirst()).doesNotContain("폐강");
		assertThat(checkAt("2026-08-18T10:01", 2).sent()).isZero();
		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isZero();
	}

	@Test
	void 조건이_있는_날에는_알림을_안_켰다가_그_뒤에_켜도_조건_없는_날에_알린다() throws Exception {
		favoriteService.add(myPhone, course.getId());
		changeGrade(myPhone, "3");
		favoriteService.add(otherPhone, course.getId());
		changeGrade(otherPhone, "1");

		alerterAt("2026-08-18T10:00").alert(List.of(opening())); // 3학년은 그날 난 자리
		checkAt("2026-08-19T09:00", 2); // 1학년은 기다리던 자리
		subscribe(myPhone, PUSH + "mine");
		subscribe(otherPhone, PUSH + "other");

		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isEqualTo(2);
	}

	@Test
	void 먼저_신청하는_학년의_날에_난_자리는_다른_학년에게_그_학년의_날에_알린다() throws Exception {
		String unknownGrade = UUID.randomUUID().toString();
		turnOn(myPhone, "third");
		changeGrade(myPhone, "3");
		turnOn(otherPhone, "first");
		changeGrade(otherPhone, "1");
		turnOn(unknownGrade, "unknown");

		alerterAt("2026-08-18T10:00").alert(List.of(opening()));
		assertThat(sentTo).containsExactly(PUSH + "third");
		checkAt("2026-08-19T09:00", 2);
		assertThat(sentTo).containsExactly(PUSH + "third", PUSH + "first");
		sentTo.clear();
		checkAt("2026-08-20T09:00", 2);
		assertThat(sentTo).containsExactlyInAnyOrder(PUSH + "third", PUSH + "first", PUSH + "unknown");
	}

	@Test
	void 신청이_시작될_때_자리가_다_찼으면_안_알리고_못_읽었으면_읽힐_때까지_기다린다() throws Exception {
		turnOn(myPhone, "mine");
		alerterAt("2026-08-20T08:50").alert(List.of(opening()));

		// 이번에 못 읽은 과목은 여석에 들어 있지 않다.
		assertThat(alerterAt("2026-08-20T09:00").alert(List.of(), Map.of()).sent()).isZero();
		assertThat(checkAt("2026-08-20T09:01", 2).sent()).isEqualTo(1);

		alerterAt("2026-08-20T18:00").alert(List.of(opening()));
		assertThat(checkAt("2026-09-01T08:00", 0).sent()).isZero();
		assertThat(checkAt("2026-09-01T08:01", 2).sent()).isZero(); // 새로 난 자리면 openings로 따로 들어온다
	}

	@Test
	void 신청이_시작되는_순간에_또_난_자리도_한_번만_알린다() throws Exception {
		turnOn(myPhone, "mine");
		alerterAt("2026-08-20T08:50").alert(List.of(opening()));

		assertThat(alerterAt("2026-08-20T09:00").alert(List.of(opening())).sent()).isEqualTo(1);
		assertThat(sentJson.getFirst()).contains("자리가 났어요");
		assertThat(checkAt("2026-08-20T09:01", 2).sent()).isZero();
	}

	@Test
	void 자리가_난_뒤에_찜했거나_찜을_풀었으면_신청이_시작돼도_알리지_않는다() throws Exception {
		turnOn(myPhone, "mine");
		alerterAt("2026-08-20T08:50").alert(List.of(opening()));
		turnOn(otherPhone, "late"); // 자리가 있는 것을 보고 찜했다
		favoriteService.remove(myPhone, course.getId());

		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isZero();
	}

	@Test
	void 자리가_난_뒤에_알림을_켜도_신청이_시작되면_알린다() throws Exception {
		favoriteService.add(myPhone, course.getId());
		alerterAt("2026-08-20T08:50").alert(List.of(opening()));
		subscribe(myPhone, PUSH + "mine");

		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isEqualTo(1);
	}

	@Test
	void 멈춘_동안_난_자리와_멈춘_동안_신청이_시작된_자리는_나중에_보내지_않는다() throws Exception {
		turnOn(myPhone, "mine");

		alertSwitchRepository.get().change(true, Instant.now());
		alerterAt("2026-08-20T08:40").alert(List.of(opening()));
		alertSwitchRepository.get().change(false, Instant.now());
		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isZero();

		alerterAt("2026-08-31T10:00").alert(List.of(opening()));
		alertSwitchRepository.get().change(true, Instant.now());
		assertThat(checkAt("2026-09-01T08:00", 2).sent()).isZero();
		alertSwitchRepository.get().change(false, Instant.now());
		assertThat(checkAt("2026-09-01T08:01", 2).sent()).isZero();
	}

	@Test
	void 기다리던_자리가_다_찬_뒤에_멈춘_동안_또_난_자리도_나중에_보내지_않는다() throws Exception {
		turnOn(myPhone, "mine");
		alerterAt("2026-08-20T08:00").alert(List.of(opening()));
		checkAt("2026-08-20T08:10", 0);

		alertSwitchRepository.get().change(true, Instant.now());
		alerterAt("2026-08-20T08:20").alert(List.of(opening()));
		alertSwitchRepository.get().change(false, Instant.now());

		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isZero();
	}

	@Test
	void 조건이_있는_날에_알린_자리가_다_찬_뒤에_멈춘_동안_또_난_자리도_나중에_보내지_않는다() throws Exception {
		turnOn(myPhone, "mine");
		changeGrade(myPhone, "3");
		alerterAt("2026-08-18T10:00").alert(List.of(opening()));
		checkAt("2026-08-18T11:00", 0);

		alertSwitchRepository.get().change(true, Instant.now());
		alerterAt("2026-08-18T12:00").alert(List.of(opening()));
		alertSwitchRepository.get().change(false, Instant.now());

		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isZero();
	}

	@Test
	void 멈췄다가_다시_켜도_멈추기_전에_나서_남아_있는_자리는_신청이_시작되면_알린다() throws Exception {
		turnOn(myPhone, "mine");
		alerterAt("2026-08-20T08:00").alert(List.of(opening()));

		alertSwitchRepository.get().change(true, Instant.now());
		checkAt("2026-08-20T08:10", 2);
		alertSwitchRepository.get().change(false, Instant.now());

		assertThat(checkAt("2026-08-20T09:00", 2).sent()).isEqualTo(1);
	}

	@Test
	void 자리가_난_뒤에_신청_날짜를_넣어도_신청이_시작되면_알린다() throws Exception {
		turnOn(myPhone, "mine");

		alerterAt("2027-02-01T10:00").alert(List.of(opening())); // 넣어둔 기간은 모두 지났다
		addPeriod("2027-02-18T09:00", "2027-02-18T17:00", null);

		assertThat(checkAt("2027-02-18T08:59", 2).sent()).isZero();
		assertThat(checkAt("2027-02-18T09:00", 2).sent()).isEqualTo(1);
	}

	@Test
	void 조건이_있는_날에는_알림에도_조건을_적는다() throws Exception {
		turnOn(myPhone, "mine");
		changeGrade(myPhone, "3");

		alerterAt("2026-08-18T10:00").alert(List.of(opening()));
		alerterAt("2026-08-20T10:00").alert(List.of(opening()));

		assertThat(sentJson.get(0)).contains("폐강, 탈락, 미신청", "10:00 확인");
		assertThat(sentJson.get(1)).doesNotContain("폐강");
	}

	@Test
	void 시험_알림은_부탁한_기기에만_보내고_멈춤_스위치를_따른다() throws Exception {
		TestAlertService testAlert = new TestAlertService(subscriptionRepository, alertSwitchRepository, this::fakeSend,
				jsonMapper);
		subscribe(myPhone, PUSH + "mine");
		subscribe(otherPhone, PUSH + "other");

		testAlert.send(myPhone);
		assertThat(sentTo).containsExactly(PUSH + "mine");

		alertSwitchRepository.get().change(true, Instant.now());
		assertThatThrownBy(() -> testAlert.send(myPhone)).hasMessageContaining("409");
		assertThat(sentTo).hasSize(1);
	}

	@Test
	void 알림을_안_켠_기기와_없어진_주소에는_시험_알림을_못_보낸다고_알려준다() throws Exception {
		TestAlertService testAlert = new TestAlertService(subscriptionRepository, alertSwitchRepository, this::fakeSend,
				jsonMapper);
		mockMvc.perform(post("/api/push/test").cookie(new Cookie("device", myPhone))).andExpect(status().isNotFound());

		subscribe(myPhone, PUSH + "gone");
		results.put(PUSH + "gone", Result.GONE);
		assertThatThrownBy(() -> testAlert.send(myPhone)).hasMessageContaining("404");
		assertThat(subscriptionRepository.findByDeviceToken(myPhone)).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = { "0", "5", "null" })
	void 없는_학년은_받지_않는다(String grade) throws Exception {
		changeGrade(myPhone, grade).andExpect(status().isBadRequest());
	}

	@Test
	void 고른_학년은_내_기기에만_남는다() throws Exception {
		changeGrade(myPhone, "2").andExpect(status().isNoContent());

		mockMvc.perform(get("/api/alert-schedule").cookie(new Cookie("device", myPhone)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.grade").value(2));
		mockMvc.perform(get("/api/alert-schedule").cookie(new Cookie("device", otherPhone)))
				.andExpect(jsonPath("$.grade").isEmpty());
	}

	@Test
	void 열쇠가_없으면_알림을_켤_수_없다고_알려준다() throws Exception {
		mockMvc.perform(get("/api/push/public-key")).andExpect(status().isServiceUnavailable());
	}

	// 새로 난 자리 없이 여석만 확인했을 때
	private AlertResult checkAt(String now, int seatsLeft) {
		return alerterAt(now).alert(List.of(), Map.of(course.getId(), seatsLeft));
	}

	// 모든 학년에게 알림을 보내는 기간을 하나 더 넣는다. note는 신청 조건이다.
	private void addPeriod(String startsAt, String endsAt, String note) {
		jdbcTemplate.update("""
				insert into registration_period (semester, name, starts_at, ends_at, min_grade, max_grade, alerts, note)
				values ('시험', '시험', ?, ?, 1, 4, true, ?)
				""", LocalDateTime.parse(startsAt), LocalDateTime.parse(endsAt), note);
	}

	private SeatChange opening() {
		return new SeatChange(course.getId(), course.getName(), course.getSection(), 0, 2);
	}

	private void turnOn(String phone, String address) throws Exception {
		favoriteService.add(phone, course.getId());
		subscribe(phone, PUSH + address).andExpect(status().isNoContent());
	}

	private ResultActions changeGrade(String phone, String grade) throws Exception {
		return mockMvc.perform(put("/api/alert-schedule/grade").cookie(new Cookie("device", phone))
				.contentType(MediaType.APPLICATION_JSON).content("{\"grade\": " + grade + "}"));
	}

	private ResultActions subscribe(String phone, String endpoint) throws Exception {
		String p256dh = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[65]);
		String auth = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[16]);
		String json = jsonMapper.writeValueAsString(
				Map.of("endpoint", endpoint, "keys", Map.of("p256dh", p256dh, "auth", auth)));
		return mockMvc.perform(put("/api/push/subscription").cookie(new Cookie("device", phone))
				.contentType(MediaType.APPLICATION_JSON).content(json));
	}
}
