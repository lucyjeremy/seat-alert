package com.seatalert.admin;

import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.push.AlertSwitch;
import com.seatalert.push.AlertSwitchRepository;

// 모든 알림을 멈추고 다시 켜는 관리자 주소
@RestController
@RequestMapping("/api/admin/alerts")
public class AdminAlertController {

	private static final Logger log = LoggerFactory.getLogger(AdminAlertController.class);

	record State(boolean stopped, Instant changedAt) {

		static State from(AlertSwitch alertSwitch) {
			return new State(alertSwitch.isStopped(), alertSwitch.getChangedAt());
		}
	}

	record ChangeRequest(Boolean stopped) {
	}

	private final AdminKey adminKey;
	private final AlertSwitchRepository alertSwitchRepository;

	AdminAlertController(AdminKey adminKey, AlertSwitchRepository alertSwitchRepository) {
		this.adminKey = adminKey;
		this.alertSwitchRepository = alertSwitchRepository;
	}

	@GetMapping
	public State get(@RequestHeader(name = "X-Admin-Key", required = false) String key) {
		adminKey.check(key);
		return State.from(alertSwitchRepository.get());
	}

	@PutMapping
	@Transactional
	public State change(@RequestHeader(name = "X-Admin-Key", required = false) String key,
			@RequestBody ChangeRequest body) {
		adminKey.check(key);
		if (body.stopped() == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "멈출지 켤지 알려줘야 해요");
		}
		AlertSwitch alertSwitch = alertSwitchRepository.get();
		alertSwitch.change(body.stopped(), Instant.now());
		log.warn(body.stopped() ? "관리자가 모든 알림을 멈췄어요" : "관리자가 알림을 다시 켰어요");
		return State.from(alertSwitch);
	}
}
