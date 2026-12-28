package com.seatalert.registration;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.device.Device;
import com.seatalert.device.DeviceCookie;
import com.seatalert.device.DeviceRepository;
import com.seatalert.push.AlertSwitchRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// 이 기기의 학년과, 그 학년에게 알림이 오는 날
@RestController
@RequestMapping("/api/alert-schedule")
public class AlertScheduleController {

	// stopped가 true면 관리자가 모든 알림을 멈춘 상태다.
	record Schedule(Integer grade, boolean stopped, List<Period> periods) {
	}

	record Period(String name, LocalDateTime startsAt, LocalDateTime endsAt, boolean open, boolean alerts, String note) {
	}

	record GradeRequest(Integer grade) {
	}

	private final DeviceRepository deviceRepository;
	private final RegistrationPeriodRepository periodRepository;
	private final AlertSwitchRepository alertSwitchRepository;
	private final DeviceCookie deviceCookie;
	private final Clock clock;

	public AlertScheduleController(DeviceRepository deviceRepository, RegistrationPeriodRepository periodRepository,
			AlertSwitchRepository alertSwitchRepository, DeviceCookie deviceCookie, Clock clock) {
		this.deviceRepository = deviceRepository;
		this.periodRepository = periodRepository;
		this.alertSwitchRepository = alertSwitchRepository;
		this.deviceCookie = deviceCookie;
		this.clock = clock;
	}

	@GetMapping
	public Schedule get(HttpServletRequest request, HttpServletResponse response) {
		Integer grade = deviceRepository.findByToken(deviceCookie.readOrCreate(request, response))
				.map(Device::getGrade)
				.orElse(null);
		LocalDateTime now = LocalDateTime.now(clock);

		List<Period> periods = periodRepository.findByEndsAtAfterOrderByStartsAt(now).stream()
				.filter(period -> period.includes(grade))
				.map(period -> new Period(period.getName(), period.getStartsAt(), period.getEndsAt(),
						period.isOpen(now), period.isAlerts(), period.getNote()))
				.toList();
		return new Schedule(grade, alertSwitchRepository.get().isStopped(), periods);
	}

	@PutMapping("/grade")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	public void changeGrade(@RequestBody GradeRequest body, HttpServletRequest request, HttpServletResponse response) {
		if (body.grade() == null || body.grade() < 1 || body.grade() > 4) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "학년은 1에서 4 사이여야 해요");
		}
		Long deviceId = deviceRepository.getOrCreateId(deviceCookie.readOrCreate(request, response));
		// 값만 바꾸면 끝날 때 JPA가 알아서 저장한다(@Transactional).
		deviceRepository.findById(deviceId).orElseThrow().changeGrade(body.grade());
	}
}
