package com.seatalert.notice;

import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

interface NoticeRepository extends JpaRepository<Notice, Long> {

	List<Notice> findAllByOrderByIdDesc(Limit limit);
}
