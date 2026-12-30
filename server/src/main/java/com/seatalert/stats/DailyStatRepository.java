package com.seatalert.stats;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface DailyStatRepository extends JpaRepository<DailyStat, LocalDate> {

	List<DailyStat> findByStatDateGreaterThanEqual(LocalDate from);

	// 확인 한 번을 그날 줄에 더한다. 그날 줄이 없으면 새로 만든다.
	@Modifying
	@Transactional
	@Query(value = """
			insert into daily_stat (stat_date, checks, failed_checks, alerts_sent, alerts_failed)
			values (:date, 1, :failedChecks, 0, 0)
			on duplicate key update checks = checks + 1,
				failed_checks = failed_checks + values(failed_checks)
			""", nativeQuery = true)
	void addCheck(LocalDate date, int failedChecks);

	// 보낸 알림과 못 보낸 알림을 그날 줄에 더한다. 알림은 확인이 끝난 뒤에도 뒤에서 보내서 따로 센다.
	@Modifying
	@Transactional
	@Query(value = """
			insert into daily_stat (stat_date, checks, failed_checks, alerts_sent, alerts_failed)
			values (:date, 0, 0, :sent, :failed)
			on duplicate key update alerts_sent = alerts_sent + values(alerts_sent),
				alerts_failed = alerts_failed + values(alerts_failed)
			""", nativeQuery = true)
	void addAlerts(LocalDate date, int sent, int failed);
}
