package com.seatalert.favorite;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

public interface FavoriteRepository extends JpaRepository<Favorite, Long> {

	@Query("select f.courseId from Favorite f where f.deviceId = :deviceId order by f.courseId")
	List<Long> findCourseIds(Long deviceId);

	long countByCourseId(Long courseId);

	// 이미 찜했으면 아무 일도 하지 않는다.
	@Modifying
	@Query(value = "insert ignore into favorite (device_id, course_id) values (:deviceId, :courseId)", nativeQuery = true)
	void addIfAbsent(Long deviceId, Long courseId);

	// 지웠으면 1, 찜한 적이 없으면 0을 돌려준다.
	@Modifying
	@Query("delete from Favorite f where f.deviceId = :deviceId and f.courseId = :courseId")
	int remove(Long deviceId, Long courseId);

	@Modifying
	@Query("update Favorite f set f.waiting = true, f.alerted = :alerted where f.id in :ids")
	void startWaiting(Collection<Long> ids, boolean alerted);

	// 아직 기다리는 찜만 잠그고 돌려준다. 다른 서버가 먼저 꺼냈거나 그사이에 푼 찜은 빠진다.
	// alerted도 봐야 한다. 다른 서버가 조건이 있는 날의 알림을 보내고 다시 기다리게 해둔 찜일 수 있다.
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select f from Favorite f where f.id in :ids and f.waiting = true and f.alerted = :alerted order by f.id")
	List<Favorite> findWaitingForUpdate(Collection<Long> ids, boolean alerted);

	@Modifying
	@Query("update Favorite f set f.waiting = false where f.id in :ids")
	void stopWaiting(Collection<Long> ids);

	@Modifying
	@Query("update Favorite f set f.waiting = false where f.courseId in :courseIds and f.waiting = true")
	void stopWaitingForCourses(Collection<Long> courseIds);
}
