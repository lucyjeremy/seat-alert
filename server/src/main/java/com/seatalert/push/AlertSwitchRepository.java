package com.seatalert.push;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AlertSwitchRepository extends JpaRepository<AlertSwitch, Integer> {

	default AlertSwitch get() {
		return findById(AlertSwitch.ID).orElseThrow();
	}
}
