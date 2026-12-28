package com.seatalert.seat;

import org.springframework.data.jpa.repository.JpaRepository;

interface SeatHistoryRepository extends JpaRepository<SeatHistory, Long> {

	long countByCourseId(Long courseId);
}
