package com.seatalert.device;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// 이 기기에 대해 저장한 것을 모두 지운다.
@RestController
public class DeviceController {

	// 문의와 사진은 device를 지우면 DB가 알아서 같이 지운다(on delete cascade).
	private static final String[] TABLES = { "favorite", "push_subscription" };

	private final DeviceRepository deviceRepository;
	private final DeviceCookie deviceCookie;
	private final JdbcClient jdbcClient;

	DeviceController(DeviceRepository deviceRepository, DeviceCookie deviceCookie, JdbcClient jdbcClient) {
		this.deviceRepository = deviceRepository;
		this.deviceCookie = deviceCookie;
		this.jdbcClient = jdbcClient;
	}

	@DeleteMapping("/api/device")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	public void forget(HttpServletRequest request, HttpServletResponse response) {
		deviceCookie.read(request).flatMap(deviceRepository::findByToken).ifPresent(device -> {
			for (String table : TABLES) {
				jdbcClient.sql("delete from " + table + " where device_id = ?").param(device.getId()).update();
			}
			jdbcClient.sql("delete from device where id = ?").param(device.getId()).update();
		});
		deviceCookie.remove(request, response);
	}
}
