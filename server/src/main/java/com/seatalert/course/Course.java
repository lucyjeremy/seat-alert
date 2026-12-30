package com.seatalert.course;

import java.time.Instant;

import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

// course 표의 한 줄. '과목번호 + 분반' 하나를 뜻한다.
@Entity
public class Course {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private String code; // 과목번호
	private String section; // 분반
	private String name; // 과목명
	private String category; // 교과구분
	private String professor; // 담당교수
	private String schedule; // 강의시간
	private int credits; // 학점
	private int capacity; // 정원
	private int seatsLeft; // 여석
	private Instant seatsCheckedAt; // 여석을 마지막으로 제대로 읽은 시각
	private boolean seatsOutdated; // 아무도 찜하지 않아서 한동안 확인을 쉬었으면 true
	private Instant unwatchedAt; // 마지막 한 명이 하트를 뺀 시각('모두 지우기'는 안 적는다). CourseRepository.markOutdated에서만 본다.

	@Embedded
	private CourseDetails details = CourseDetails.EMPTY;

	// JPA가 표에서 읽어올 때 쓴다.
	protected Course() {
	}

	public Course(String code, String section, String name, String category, String professor, String schedule,
			int credits, int capacity, int seatsLeft) {
		this.code = code;
		this.section = section;
		this.name = name;
		this.category = category;
		this.professor = professor;
		this.schedule = schedule;
		this.credits = credits;
		this.capacity = capacity;
		this.seatsLeft = seatsLeft;
	}

	public Long getId() {
		return id;
	}

	public String getCode() {
		return code;
	}

	public String getSection() {
		return section;
	}

	public String getName() {
		return name;
	}

	public String getCategory() {
		return category;
	}

	public String getProfessor() {
		return professor;
	}

	public String getSchedule() {
		return schedule;
	}

	public int getCredits() {
		return credits;
	}

	public int getCapacity() {
		return capacity;
	}

	public int getSeatsLeft() {
		return seatsLeft;
	}

	public Instant getSeatsCheckedAt() {
		return seatsCheckedAt;
	}

	public boolean isSeatsOutdated() {
		return seatsOutdated;
	}

	public CourseDetails getDetails() {
		return details;
	}

	void updateInfo(String category, String schedule, CourseDetails details) {
		this.category = category;
		this.schedule = schedule;
		this.details = details;
	}

	public void updateSeats(int seatsLeft, Instant checkedAt) {
		this.seatsLeft = seatsLeft;
		this.seatsCheckedAt = checkedAt;
		this.seatsOutdated = false;
	}
}
