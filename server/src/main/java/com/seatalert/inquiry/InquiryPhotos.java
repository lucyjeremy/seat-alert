package com.seatalert.inquiry;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

// 문의에 붙인 사진을 넣고 꺼낸다. 사진은 크기만 하고 다른 칸이 없어서 JPA를 쓰지 않고 SQL로 바로 다룬다.
@Component
class InquiryPhotos {

	record Photo(String type, byte[] data) {
	}

	private final JdbcClient jdbcClient;

	InquiryPhotos(JdbcClient jdbcClient) {
		this.jdbcClient = jdbcClient;
	}

	void save(Long inquiryId, Photo photo) {
		jdbcClient.sql("insert into inquiry_photo (inquiry_id, type, data) values (?, ?, ?)")
				.params(inquiryId, photo.type(), photo.data())
				.update();
	}

	Optional<Photo> find(Long inquiryId) {
		return jdbcClient.sql("select type, data from inquiry_photo where inquiry_id = ?")
				.param(inquiryId)
				.query((row, index) -> new Photo(row.getString("type"), row.getBytes("data")))
				.optional();
	}

	// 이 중에서 사진이 붙은 문의의 id
	Set<Long> findIdsWithPhoto(List<Long> inquiryIds) {
		if (inquiryIds.isEmpty()) {
			return Set.of();
		}
		return jdbcClient.sql("select inquiry_id from inquiry_photo where inquiry_id in (:ids)")
				.param("ids", inquiryIds)
				.query(Long.class)
				.stream()
				.collect(Collectors.toSet());
	}

	// 파일 이름이나 브라우저가 알려준 종류는 믿지 않고, 파일 맨 앞의 글자를 직접 본다. 사진이 아니면 빈 값을 돌려준다.
	static Optional<String> readType(byte[] data) {
		if (startsWith(data, 0, 0xFF, 0xD8, 0xFF)) {
			return Optional.of("image/jpeg");
		}
		if (startsWith(data, 0, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)) {
			return Optional.of("image/png");
		}
		if (startsWith(data, 0, 'R', 'I', 'F', 'F') && startsWith(data, 8, 'W', 'E', 'B', 'P')) {
			return Optional.of("image/webp");
		}
		return Optional.empty();
	}

	private static boolean startsWith(byte[] data, int start, int... expected) {
		if (data.length < start + expected.length) {
			return false;
		}
		for (int i = 0; i < expected.length; i++) {
			if ((data[start + i] & 0xFF) != expected[i]) {
				return false;
			}
		}
		return true;
	}
}
