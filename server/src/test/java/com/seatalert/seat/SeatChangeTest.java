package com.seatalert.seat;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SeatChangeTest {

	@ParameterizedTest(name = "{0}에서 {1}이 되면 알림 대상: {2}")
	@CsvSource({ "0, 1, true", "0, 5, true", "2, 3, false", "1, 2, false", "3, 0, false", "3, 1, false", "0, 0, false" })
	void 영에서_늘어났을_때만_자리가_난_것이다(int before, int after, boolean expected) {
		assertThat(new SeatChange(1L, "달빛 글쓰기", "001", before, after).isOpening()).isEqualTo(expected);
	}
}
