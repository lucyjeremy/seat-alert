package com.seatalert.seat;

import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

interface SeatHistoryRepository extends JpaRepository<SeatHistory, Long> {

	long countByCourseId(Long courseId);

	// 새 기록부터
	List<SeatHistory> findByCourseIdAndChangedAtAfterOrderByChangedAtDescIdDesc(Long courseId, Instant after,
			Limit limit);

	void deleteByCourseId(Long courseId);
}
