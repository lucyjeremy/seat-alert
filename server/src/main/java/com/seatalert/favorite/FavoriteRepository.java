package com.seatalert.favorite;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface FavoriteRepository extends JpaRepository<Favorite, Long> {

	@Query("select f.courseId from Favorite f where f.deviceId = :deviceId order by f.courseId")
	List<Long> findCourseIds(Long deviceId);

	long countByCourseId(Long courseId);

	// 이미 찜했으면 아무 일도 하지 않는다.
	@Modifying
	@Query(value = "insert ignore into favorite (device_id, course_id) values (:deviceId, :courseId)", nativeQuery = true)
	void addIfAbsent(Long deviceId, Long courseId);

	@Modifying
	@Query("delete from Favorite f where f.deviceId = :deviceId and f.courseId = :courseId")
	void remove(Long deviceId, Long courseId);
}
