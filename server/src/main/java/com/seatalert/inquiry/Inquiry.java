package com.seatalert.inquiry;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

// inquiry 표의 한 줄. 문의나 신고 하나를 뜻한다.
@Entity
class Inquiry {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private Long deviceId;

	@Enumerated(EnumType.STRING)
	private InquiryKind kind;

	private String content;
	private String browser;
	private Instant createdAt;
	private String answer;
	private Instant answeredAt;

	protected Inquiry() {
	}

	Inquiry(Long deviceId, InquiryKind kind, String content, String browser, Instant createdAt) {
		this.deviceId = deviceId;
		this.kind = kind;
		this.content = content;
		this.browser = browser;
		this.createdAt = createdAt;
	}

	void answer(String answer, Instant answeredAt) {
		this.answer = answer;
		this.answeredAt = answeredAt;
	}

	Long getId() {
		return id;
	}

	Long getDeviceId() {
		return deviceId;
	}

	InquiryKind getKind() {
		return kind;
	}

	String getContent() {
		return content;
	}

	String getBrowser() {
		return browser;
	}

	Instant getCreatedAt() {
		return createdAt;
	}

	String getAnswer() {
		return answer;
	}

	Instant getAnsweredAt() {
		return answeredAt;
	}
}
