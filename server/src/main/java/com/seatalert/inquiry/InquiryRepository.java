package com.seatalert.inquiry;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface InquiryRepository extends JpaRepository<Inquiry, Long> {

	List<Inquiry> findByDeviceIdOrderByIdDesc(Long deviceId);

	Optional<Inquiry> findByIdAndDeviceId(Long id, Long deviceId);

	// 답변하지 않은 것을 오래 기다린 순서로 먼저, 그다음에 답변한 것을 새것부터.
	@Query("""
			select i from Inquiry i
			order by case when i.answer is null then 0 else 1 end, case when i.answer is null then i.id else -i.id end
			""")
	List<Inquiry> findWaitingFirst(Limit limit);

	@Query(value = """
			select count(*) from inquiry_photo p join inquiry i on i.id = p.inquiry_id where i.created_at > :after
			""", nativeQuery = true)
	long countPhotosAfter(Instant after);

	long countByAnswerIsNull();

	long countByCreatedAtAfter(Instant after);

	long countByDeviceIdAndCreatedAtAfter(Long deviceId, Instant after);
}
