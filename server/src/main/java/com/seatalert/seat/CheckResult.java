package com.seatalert.seat;

import java.util.List;

// 한 번 확인한 결과. 0에서 늘어난 과목들과, 실제로 보낸 알림 수
public record CheckResult(List<SeatChange> openings, int sentAlerts) {
}
