package com.seatalert.course;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

// 함수 이름만 규칙대로 지으면 스프링이 SQL을 대신 만들어 준다.
public interface CourseRepository extends JpaRepository<Course, Long> {

	List<Course> findAllByOrderByCodeAscSectionAsc();

	// 한 기기라도 찜한 과목
	@Query("select c from Course c where exists (select 1 from Favorite f where f.courseId = c.id)")
	List<Course> findFavorited();

	// 어느 과목이든 여석을 마지막으로 제대로 읽은 시각. 읽은 적이 없으면 null
	@Query("select max(c.seatsCheckedAt) from Course c")
	Instant findLastCheckedAt();
}
