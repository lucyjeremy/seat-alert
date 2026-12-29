package com.seatalert.inquiry;

import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

// 문의한 기기가 알림을 켰는지, 학년을 골랐는지, 몇 과목을 찜했는지 한 번에 찾는다.
@Component
class DeviceStates {

	record DeviceState(Long deviceId, boolean alertsOn, Integer grade, int favorites) {
	}

	private final JdbcClient jdbcClient;

	DeviceStates(JdbcClient jdbcClient) {
		this.jdbcClient = jdbcClient;
	}

	List<DeviceState> find(List<Long> deviceIds) {
		if (deviceIds.isEmpty()) {
			return List.of();
		}
		return jdbcClient.sql("""
				select d.id, d.grade,
					(select count(*) from push_subscription s where s.device_id = d.id) as subscriptions,
					(select count(*) from favorite f where f.device_id = d.id) as favorites
				from device d where d.id in (:ids)
				""")
				.param("ids", deviceIds)
				.query((row, index) -> new DeviceState(row.getLong("id"), row.getInt("subscriptions") > 0,
						row.getObject("grade", Integer.class), row.getInt("favorites")))
				.list();
	}
}
