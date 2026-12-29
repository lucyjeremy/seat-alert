package com.seatalert.admin;

import java.time.Instant;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface AdminSessionRepository extends JpaRepository<AdminSession, Long> {

	boolean existsByTokenHashAndExpiresAtAfter(String tokenHash, Instant now);

	@Modifying
	@Query("delete from AdminSession s where s.tokenHash = :tokenHash")
	void removeByTokenHash(String tokenHash);

	@Modifying
	@Query("delete from AdminSession s where s.expiresAt <= :now")
	void removeExpired(Instant now);
}
