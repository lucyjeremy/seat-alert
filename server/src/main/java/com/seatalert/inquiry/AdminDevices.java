package com.seatalert.inquiry;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.device.DeviceRepository;
import com.seatalert.push.DeviceAlerter;

// 새 문의가 오면 알림을 받을 관리자 기기들
@Component
class AdminDevices {

	private final JdbcClient jdbcClient;
	private final DeviceRepository deviceRepository;
	private final DeviceAlerter deviceAlerter;

	AdminDevices(JdbcClient jdbcClient, DeviceRepository deviceRepository, DeviceAlerter deviceAlerter) {
		this.jdbcClient = jdbcClient;
		this.deviceRepository = deviceRepository;
		this.deviceAlerter = deviceAlerter;
	}

	@Transactional(readOnly = true)
	public boolean contains(String token) {
		return deviceRepository.findByToken(token)
				.map(device -> jdbcClient.sql("select count(*) from admin_device where device_id = ?")
						.param(device.getId())
						.query(Long.class)
						.single() > 0)
				.orElse(false);
	}

	@Transactional
	public void add(String token) {
		jdbcClient.sql("insert ignore into admin_device (device_id) values (?)")
				.param(deviceRepository.getOrCreateId(token))
				.update();
	}

	@Transactional
	public void remove(String token) {
		deviceRepository.findByToken(token)
				.ifPresent(device -> jdbcClient.sql("delete from admin_device where device_id = ?")
						.param(device.getId())
						.update());
	}

	// 문의 내용은 잠금 화면에 뜨지 않게 적지 않는다.
	void alertNewInquiry() {
		jdbcClient.sql("select device_id from admin_device")
				.query(Long.class)
				.list()
				.forEach(deviceId -> deviceAlerter.sendLater(deviceId, "새 문의가 왔어요", "관리자 화면에서 답변할 수 있어요.",
						"inquiry-new", "/admin"));
	}
}
