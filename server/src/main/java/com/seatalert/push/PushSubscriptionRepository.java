package com.seatalert.push;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

	// 이 과목을 찜했고 알림도 켠 기기들. 날짜와 학년은 SeatAlerter에서 따진다.
	@Query("""
			select new com.seatalert.push.Recipient(s, d.grade)
			from PushSubscription s join Device d on d.id = s.deviceId
			where exists (select 1 from Favorite f where f.deviceId = s.deviceId and f.courseId = :courseId)
			""")
	List<Recipient> findRecipients(Long courseId);

	@Query("select s from PushSubscription s join Device d on d.id = s.deviceId where d.token = :token")
	Optional<PushSubscription> findByDeviceToken(String token);

	Optional<PushSubscription> findByDeviceId(Long deviceId);

	// 기기에 주소가 없으면 넣고, 있으면 새 주소로 바꾼다.
	@Modifying
	@Query(value = """
			insert into push_subscription (device_id, endpoint, p256dh, auth)
			values (:deviceId, :endpoint, :p256dh, :auth)
			on duplicate key update endpoint = values(endpoint), p256dh = values(p256dh), auth = values(auth)
			""", nativeQuery = true)
	void addOrReplace(Long deviceId, String endpoint, String p256dh, String auth);

	// 쿠키를 지워서 기기 번호가 바뀐 경우, 예전 번호로 저장된 같은 주소를 지운다. 안 그러면 알림이 두 번 간다.
	@Modifying
	@Query("delete from PushSubscription s where s.endpoint = :endpoint and s.deviceId <> :deviceId")
	void removeFromOtherDevices(String endpoint, Long deviceId);

	@Modifying
	@Query("delete from PushSubscription s where s.deviceId = :deviceId")
	void removeByDeviceId(Long deviceId);

	// 그 사이에 새 주소로 바뀌었으면 지우지 않는다.
	@Modifying
	@Transactional
	@Query("delete from PushSubscription s where s.id = :id and s.endpoint = :endpoint")
	void removeGone(Long id, String endpoint);
}
