package com.seatalert.push;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.device.DeviceCookie;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@RestController
@RequestMapping("/api/push")
class PushController {

	record PublicKey(String publicKey) {
	}

	// 브라우저가 만들어 주는 알림 주소의 모양
	record SubscriptionRequest(String endpoint, Keys keys) {
		record Keys(String p256dh, String auth) {
		}
	}

	private final PushSubscriptionService subscriptionService;
	private final TestAlertService testAlertService;
	private final WebPushSender webPushSender;
	private final DeviceCookie deviceCookie;

	PushController(PushSubscriptionService subscriptionService, TestAlertService testAlertService,
			WebPushSender webPushSender, DeviceCookie deviceCookie) {
		this.subscriptionService = subscriptionService;
		this.testAlertService = testAlertService;
		this.webPushSender = webPushSender;
		this.deviceCookie = deviceCookie;
	}

	// 브라우저가 알림 주소를 만들 때 필요한 공개 열쇠. 비밀 열쇠와 달리 남이 봐도 된다.
	@GetMapping("/public-key")
	PublicKey publicKey() {
		if (!webPushSender.isEnabled()) {
			throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "알림용 열쇠가 없어요");
		}
		return new PublicKey(webPushSender.getPublicKey());
	}

	@PutMapping("/subscription")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void save(@RequestBody SubscriptionRequest body, HttpServletRequest request, HttpServletResponse response) {
		if (body.keys() == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "알림 주소가 올바르지 않아요");
		}
		subscriptionService.save(deviceCookie.readOrCreate(request, response), body.endpoint(), body.keys().p256dh(),
				body.keys().auth());
	}

	@DeleteMapping("/subscription")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(HttpServletRequest request, HttpServletResponse response) {
		subscriptionService.remove(deviceCookie.readOrCreate(request, response));
	}

	// 이 기기에만 시험 알림을 보낸다.
	@PostMapping("/test")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void sendTest(HttpServletRequest request, HttpServletResponse response) {
		testAlertService.send(deviceCookie.readOrCreate(request, response));
	}
}
