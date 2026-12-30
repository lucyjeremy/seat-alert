package com.seatalert.push;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import com.seatalert.registration.ClockConfig;

// 신청할 날을 기다리던 알림을 서버가 여러 대이거나 중간에 실패해도 한 번만 꺼내는지 본다.
// 다른 테스트와 달리 진짜로 저장해야 해서 @Transactional을 쓰지 않고, 끝나면 직접 원래대로 돌린다.
@SpringBootTest
class AlertPlannerTest {

	private static final int SERVERS = 8;

	@Autowired
	private AlertPlanner alertPlanner;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private final String phone = UUID.randomUUID().toString();
	private Long courseId;
	private Long deviceId;

	@BeforeEach
	void setUp() {
		LocalDateTime now = LocalDateTime.now(ClockConfig.KOREA);
		jdbcTemplate.update("""
				insert into registration_period (semester, name, starts_at, ends_at, min_grade, max_grade, alerts)
				values ('시험', '시험', ?, ?, 1, 4, true)
				""", now.minusHours(1), now.plusHours(1));
		courseId = jdbcTemplate.queryForObject("select min(id) from course", Long.class);
		jdbcTemplate.update("insert into device (token) values (?)", phone);
		deviceId = jdbcTemplate.queryForObject("select id from device where token = ?", Long.class, phone);
		jdbcTemplate.update("insert into favorite (device_id, course_id, waiting) values (?, ?, true)", deviceId, courseId);
		jdbcTemplate.update("insert into push_subscription (device_id, endpoint, p256dh, auth) values (?, ?, '', '')",
				deviceId, "https://fcm.googleapis.com/fcm/send/" + phone);
	}

	@AfterEach
	void tearDown() {
		jdbcTemplate.update("delete from push_subscription where device_id = ?", deviceId);
		jdbcTemplate.update("delete from favorite where device_id = ?", deviceId);
		jdbcTemplate.update("delete from device where id = ?", deviceId);
		jdbcTemplate.update("delete from registration_period where semester = '시험'");
	}

	@Test
	void 서버_여러_대가_동시에_꺼내도_한_번만_나온다() throws Exception {
		assertThat(planOnAllServers()).isEqualTo(1);
	}

	// 조건이 있는 날에는 꺼낸 찜을 다시 기다리게 한다. 늦게 온 서버가 그것을 또 꺼내면 안 된다.
	@Test
	void 조건이_있는_날에도_한_번만_나오고_조건_없는_날에_한_번_더_나온다() throws Exception {
		changeNote("해당하는 사람만 신청할 수 있어요");
		assertThat(planOnAllServers()).isEqualTo(1);
		assertThat(planOnAllServers()).isZero();

		changeNote(null);
		assertThat(planOnAllServers()).isEqualTo(1);
		assertThat(planOnAllServers()).isZero();
	}

	private void changeNote(String note) {
		jdbcTemplate.update("update registration_period set note = ? where semester = '시험'", note);
	}

	private long planOnAllServers() {
		List<Future<List<SeatAlert>>> plans = new ArrayList<>();
		try (var executor = Executors.newFixedThreadPool(SERVERS)) {
			for (int i = 0; i < SERVERS; i++) {
				plans.add(executor.submit(() -> alertPlanner.plan(List.of(), Map.of(courseId, 2))));
			}
		}

		return plans.stream().map(Future::resultNow).mapToLong(List::size).sum();
	}

	@Test
	void 꺼내다가_실패하면_다음에_다시_나온다() {
		jdbcTemplate.update("delete from alert_switch"); // 스위치를 못 읽어서 실패한다
		try {
			assertThatThrownBy(() -> alertPlanner.plan(List.of(), Map.of(courseId, 2)));
		}
		finally {
			jdbcTemplate.update("insert into alert_switch (id, stopped, changed_at) values (1, false, current_timestamp)");
		}

		assertThat(alertPlanner.plan(List.of(), Map.of(courseId, 2))).hasSize(1);
		assertThat(alertPlanner.plan(List.of(), Map.of(courseId, 2))).isEmpty();
	}
}
