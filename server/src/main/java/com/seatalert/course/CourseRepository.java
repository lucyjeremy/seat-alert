package com.seatalert.course;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

// 함수 이름만 규칙대로 지으면 스프링이 SQL을 대신 만들어 준다.
public interface CourseRepository extends JpaRepository<Course, Long> {

	record CheckedSeat(Long id, int seatsLeft, Instant checkedAt) {
	}

	List<Course> findAllByOrderByCodeAscSectionAsc();

	List<Course> findByCodeStartingWithAndDetailsClassType(String code, String classType);

	// 한 기기라도 찜한 과목
	@Query("select c from Course c where exists (select 1 from Favorite f where f.courseId = c.id)")
	List<Course> findFavorited();

	// 저장이 끝날 때까지 다른 서버가 같은 과목을 못 고치게 잠그고 읽는다.
	// 안 그러면 서버 두 대가 모두 '0에서 늘었다'고 보고 알림을 두 번 보낼 수 있다.
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select c from Course c where c.id in :ids order by c.id")
	List<Course> findAllForUpdate(Collection<Long> ids);

	// 여석이 그대로인 과목은 확인한 시각만 한꺼번에 고친다.
	@Modifying
	@Query("update Course c set c.seatsCheckedAt = :checkedAt where c.id in :ids")
	void updateCheckedAt(Collection<Long> ids, Instant checkedAt);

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
