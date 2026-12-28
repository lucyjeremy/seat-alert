package com.seatalert.registration;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface RegistrationPeriodRepository extends JpaRepository<RegistrationPeriod, Long> {

	// 아직 끝나지 않은 기간을 빠른 순서로
	List<RegistrationPeriod> findByEndsAtAfterOrderByStartsAt(LocalDateTime now);
}
