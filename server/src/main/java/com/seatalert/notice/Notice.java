package com.seatalert.notice;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

// notice 표의 한 줄. 공지 하나를 뜻한다.
@Entity
class Notice {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private String title;

	@JdbcTypeCode(SqlTypes.LONGVARCHAR) // DB에서 text인 칸
	private String content;

	private Instant createdAt;
	private Instant updatedAt;

	protected Notice() {
	}

	Notice(String title, String content, Instant now) {
		this.title = title;
		this.content = content;
		this.createdAt = now;
		this.updatedAt = now;
	}

	void change(String title, String content, Instant now) {
		this.title = title;
		this.content = content;
		this.updatedAt = now;
	}

	Long getId() {
		return id;
	}

	String getTitle() {
		return title;
	}

	String getContent() {
		return content;
	}

	Instant getCreatedAt() {
		return createdAt;
	}

	Instant getUpdatedAt() {
		return updatedAt;
	}
}
