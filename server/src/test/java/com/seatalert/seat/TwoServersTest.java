package com.seatalert.seat;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

// 서버가 여러 대인 것처럼 같은 일을 동시에 시켜 본다.
// 다른 테스트와 달리 진짜로 저장해야 해서 @Transactional을 쓰지 않고, 끝나면 직접 원래대로 돌린다.
@SpringBootTest
class TwoServersTest {

	private static final int SERVERS = 8;

	@Autowired
	private SeatRecorder seatRecorder;

	@Autowired
	private CheckLockRepository checkLockRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private Long courseId;

	@BeforeEach
	void setUp() {
		courseId = jdbcTemplate.queryForObject("select min(id) from course where seats_left = 0", Long.class);
		jdbcTemplate.update("update course set seats_checked_at = current_timestamp where id = ?", courseId);
	}

	@AfterEach
	void tearDown() {
		jdbcTemplate.update("delete from seat_history where course_id = ?", courseId);
		jdbcTemplate.update("update course set seats_left = 0, seats_checked_at = null where id = ?", courseId);
		jdbcTemplate.update("update check_lock set locked_until = '2026-01-01 00:00:00'");
	}

	@Test
	void 같은_자리를_동시에_저장해도_한_번만_새_자리로_본다() throws Exception {
		List<List<SeatChange>> changes = runTogether(() -> seatRecorder.save(Map.of(courseId, 3)));

		assertThat(changes.stream().flatMap(List::stream).filter(SeatChange::isOpening)).hasSize(1);
		assertThat(jdbcTemplate.queryForObject("select count(*) from seat_history where course_id = ?", Integer.class,
				courseId)).isEqualTo(1);
	}

	@Test
	void 동시에_맡겠다고_해도_한_대만_맡고_시간이_지나면_다시_맡을_수_있다() throws Exception {
		Instant now = Instant.parse("2026-12-30T01:00:00Z");
		Instant until = now.plusSeconds(54);

		List<Integer> results = runTogether(() -> checkLockRepository.tryLock(now, until));

		assertThat(results).containsOnlyOnce(1).filteredOn(result -> result == 0).hasSize(SERVERS - 1);
		assertThat(checkLockRepository.tryLock(until.minusMillis(1), until)).isZero();
		assertThat(checkLockRepository.tryLock(until, until.plusSeconds(54))).isEqualTo(1);
	}

	private static <T> List<T> runTogether(Callable<T> job) throws Exception {
		List<Future<T>> futures = new ArrayList<>();
		try (var executor = Executors.newFixedThreadPool(SERVERS)) {
			for (int i = 0; i < SERVERS; i++) {
				futures.add(executor.submit(job));
			}
		}
		List<T> results = new ArrayList<>();
		for (Future<T> future : futures) {
			results.add(future.get());
		}
		return results;
	}
}
