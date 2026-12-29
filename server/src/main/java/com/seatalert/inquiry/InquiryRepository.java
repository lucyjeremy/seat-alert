package com.seatalert.inquiry;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

interface InquiryRepository extends JpaRepository<Inquiry, Long> {

	List<Inquiry> findByDeviceIdOrderByIdDesc(Long deviceId);

	Optional<Inquiry> findByIdAndDeviceId(Long id, Long deviceId);

	List<Inquiry> findAllByOrderByIdDesc(Limit limit);

	long countByAnswerIsNull();

	long countByCreatedAtAfter(Instant after);

	long countByDeviceIdAndCreatedAtAfter(Long deviceId, Instant after);
}
