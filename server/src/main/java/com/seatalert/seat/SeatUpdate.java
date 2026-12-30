package com.seatalert.seat;

import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;

import tools.jackson.databind.json.JsonMapper;

// 열린 화면에 보낼 것 하나. web/src/lib/liveSeats.ts가 받는다.
// 한 번 만들면 바뀌지 않아서 여러 연결이 같이 쓴다. 화면 500개에 보내도 JSON은 한 번만 만든다.
class SeatUpdate {

	private record Seats(Instant checkedAt, Collection<SeatResponse> seats) {
	}

	private record Ping(Instant checkedAt) {
	}

	private final String name;
	private final Instant checkedAt; // 확인하는 과목을 빠짐없이 확인한 마지막 시각. 그런 적이 없으면 null
	private final Map<Long, SeatResponse> seats;
	private String json;

	private SeatUpdate(String name, Instant checkedAt, Map<Long, SeatResponse> seats) {
		this.name = name;
		this.checkedAt = checkedAt;
		this.seats = seats;
	}

	// 연결하자마자 보내는 전체
	static SeatUpdate all(Instant checkedAt, Map<Long, SeatResponse> seats) {
		return new SeatUpdate("seats", checkedAt, seats);
	}

	static SeatUpdate changes(Instant checkedAt, Map<Long, SeatResponse> seats) {
		return new SeatUpdate("changes", checkedAt, seats);
	}

	// 바뀐 것이 없어도 연결이 살아 있고 확인도 돌고 있다는 신호
	static SeatUpdate ping(Instant checkedAt) {
		return new SeatUpdate("ping", checkedAt, Map.of());
	}

	// 아직 못 보낸 것에 새것을 합친다. 같은 과목은 새것만 남는다.
	SeatUpdate merge(SeatUpdate newer) {
		if (seats.isEmpty()) {
			return newer;
		}
		Map<Long, SeatResponse> merged = new LinkedHashMap<>(seats);
		merged.putAll(newer.seats);
		return changes(newer.checkedAt, merged);
	}

	synchronized String toJson(JsonMapper jsonMapper) {
		if (json == null) {
			json = jsonMapper.writeValueAsString(name.equals("ping") ? new Ping(checkedAt) : new Seats(checkedAt, seats.values()));
		}
		return json;
	}

	String name() {
		return name;
	}

	Instant checkedAt() {
		return checkedAt;
	}

	Map<Long, SeatResponse> seats() {
		return seats;
	}
}
