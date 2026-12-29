package com.seatalert.seat;

import java.time.Instant;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface CheckLockRepository extends JpaRepository<CheckLock, Integer> {

	// 아무도 안 맡았으면 맡고 1을, 다른 서버가 맡고 있으면 0을 돌려준다.
	// 확인과 적기를 한 번에 해서, 두 서버가 동시에 물어봐도 하나만 1을 받는다.
	@Modifying
	@Transactional
	@Query("update CheckLock l set l.lockedUntil = :until where l.id = 1 and l.lockedUntil <= :now")
	int tryLock(Instant now, Instant until);
}
