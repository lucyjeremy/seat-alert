package com.seatalert.admin;

import java.security.Key;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;

import org.jose4j.jwa.AlgorithmConstraints.ConstraintType;
import org.jose4j.jws.AlgorithmIdentifiers;
import org.jose4j.jws.JsonWebSignature;
import org.jose4j.jwt.JwtClaims;
import org.jose4j.jwt.NumericDate;
import org.jose4j.jwt.consumer.InvalidJwtException;
import org.jose4j.jwt.consumer.JwtConsumer;
import org.jose4j.jwt.consumer.JwtConsumerBuilder;
import org.jose4j.keys.HmacKey;
import org.jose4j.lang.JoseException;
import org.springframework.stereotype.Component;

// 관리자에게 주는 10분짜리 출입증(Access Token). 우리 서버가 서명해서 남이 만들거나 고칠 수 없다.
@Component
class AccessTokens {

	static final Duration LIFETIME = Duration.ofMinutes(10);

	private static final String SUBJECT = "admin";

	private final Key signingKey;
	private final JwtConsumer consumer;

	AccessTokens() {
		// 서명 열쇠는 켤 때마다 새로 만든다. 껐다 켜면 전에 준 출입증은 못 쓰지만, 화면이 알아서 새로 받는다.
		byte[] bytes = new byte[32];
		new SecureRandom().nextBytes(bytes);
		this.signingKey = new HmacKey(bytes);
		this.consumer = new JwtConsumerBuilder().setRequireExpirationTime()
				.setExpectedSubject(SUBJECT)
				.setVerificationKey(signingKey)
				.setJwsAlgorithmConstraints(ConstraintType.PERMIT, AlgorithmIdentifiers.HMAC_SHA256)
				.build();
	}

	String create(Instant now) {
		JwtClaims claims = new JwtClaims();
		claims.setSubject(SUBJECT);
		claims.setExpirationTime(NumericDate.fromMilliseconds(now.plus(LIFETIME).toEpochMilli()));

		JsonWebSignature signature = new JsonWebSignature();
		signature.setPayload(claims.toJson());
		signature.setAlgorithmHeaderValue(AlgorithmIdentifiers.HMAC_SHA256);
		signature.setKey(signingKey);
		try {
			return signature.getCompactSerialization();
		}
		catch (JoseException e) {
			throw new IllegalStateException(e);
		}
	}

	boolean isValid(String token) {
		try {
			consumer.processToClaims(token);
			return true;
		}
		catch (InvalidJwtException e) {
			return false;
		}
	}
}
