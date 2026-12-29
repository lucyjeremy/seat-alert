package com.seatalert.push;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

// push_subscription 표의 한 줄. 기기 하나의 알림 주소를 뜻한다.
@Entity
public class PushSubscription {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private Long deviceId;
	private String endpoint;
	private String p256dh;
	private String auth;

	protected PushSubscription() {
	}

	PushSubscription(Long deviceId, String endpoint, String p256dh, String auth) {
		this.deviceId = deviceId;
		this.endpoint = endpoint;
		this.p256dh = p256dh;
		this.auth = auth;
	}

	public Long getId() {
		return id;
	}

	public String getEndpoint() {
		return endpoint;
	}

	public String getP256dh() {
		return p256dh;
	}

	public String getAuth() {
		return auth;
	}
}
