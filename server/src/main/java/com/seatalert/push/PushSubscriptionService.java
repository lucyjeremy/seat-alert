package com.seatalert.push;

import java.net.URI;
import java.util.Base64;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.device.DeviceRepository;

@Service
class PushSubscriptionService {

	// 알림을 전달해 주는 회사들의 주소. 아무 주소나 받으면 우리 서버가 엉뚱한 곳에 요청을 보내는 데 이용당할 수 있다.
	private static final List<String> ALLOWED_HOSTS = List.of("fcm.googleapis.com", "jmt17.google.com");
	private static final List<String> ALLOWED_HOST_SUFFIXES = List.of(".push.apple.com", ".push.services.mozilla.com",
			".notify.windows.com");

	private final DeviceRepository deviceRepository;
	private final PushSubscriptionRepository subscriptionRepository;

	PushSubscriptionService(DeviceRepository deviceRepository, PushSubscriptionRepository subscriptionRepository) {
		this.deviceRepository = deviceRepository;
		this.subscriptionRepository = subscriptionRepository;
	}

	@Transactional
	public void save(String token, String endpoint, String p256dh, String auth) {
		if (!isAllowedEndpoint(endpoint) || !hasByteLength(p256dh, 65) || !hasByteLength(auth, 16)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "알림 주소가 올바르지 않아요");
		}
		Long deviceId = deviceRepository.getOrCreateId(token);
		subscriptionRepository.removeFromOtherDevices(endpoint, deviceId);
		subscriptionRepository.addOrReplace(deviceId, endpoint, p256dh, auth);
	}

	@Transactional
	public void remove(String token) {
		deviceRepository.findByToken(token)
				.ifPresent(device -> subscriptionRepository.removeByDeviceId(device.getId()));
	}

	private static boolean isAllowedEndpoint(String endpoint) {
		if (endpoint == null || endpoint.length() > 1000) {
			return false;
		}
		try {
			URI uri = URI.create(endpoint);
			String host = uri.getHost();
			return "https".equals(uri.getScheme()) && host != null && uri.getUserInfo() == null
					&& (uri.getPort() == -1 || uri.getPort() == 443)
					&& (ALLOWED_HOSTS.contains(host) || ALLOWED_HOST_SUFFIXES.stream().anyMatch(host::endsWith));
		}
		catch (IllegalArgumentException e) {
			return false;
		}
	}

	private static boolean hasByteLength(String base64, int length) {
		if (base64 == null || base64.length() > 100) {
			return false;
		}
		try {
			return Base64.getUrlDecoder().decode(base64).length == length;
		}
		catch (IllegalArgumentException e) {
			return false;
		}
	}
}
