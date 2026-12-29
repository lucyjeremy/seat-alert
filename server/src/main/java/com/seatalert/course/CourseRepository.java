package com.seatalert.course;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

// 함수 이름만 규칙대로 지으면 스프링이 SQL을 대신 만들어 준다.
public interface CourseRepository extends JpaRepository<Course, Long> {

	record CheckedSeat(Long id, int seatsLeft, Instant checkedAt) {
	}

	List<Course> findAllByOrderByCodeAscSectionAsc();

	// 한 기기라도 찜한 과목
	@Query("select c from Course c where exists (select 1 from Favorite f where f.courseId = c.id)")
	List<Course> findFavorited();

	// 여석을 한 번이라도 확인한 과목의 여석. 과목 전체를 읽지 않고 세 칸만 읽는다.
	@Query("""
			select new com.seatalert.course.CourseRepository$CheckedSeat(c.id, c.seatsLeft, c.seatsCheckedAt)
			from Course c where c.seatsCheckedAt is not null
			""")
	List<CheckedSeat> findCheckedSeats();

	// 어느 과목이든 여석을 마지막으로 제대로 읽은 시각. 읽은 적이 없으면 null
	@Query("select max(c.seatsCheckedAt) from Course c")
	Instant findLastCheckedAt();
}
