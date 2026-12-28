package com.seatalert.device;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DeviceRepository extends JpaRepository<Device, Long> {

	Optional<Device> findByToken(String token);

	// 이미 있는 기기면 아무 일도 하지 않는다. 찜 두 개를 동시에 눌러도 기기가 두 번 만들어지지 않는다.
	@Modifying
	@Query(value = "insert ignore into device (token) values (:token)", nativeQuery = true)
	void addIfAbsent(String token);

	// 처음 온 기기면 저장하고 id를 돌려준다. @Transactional 안에서 불러야 한다.
	default Long getOrCreateId(String token) {
		addIfAbsent(token);
		return findByToken(token).orElseThrow().getId();
	}
}
