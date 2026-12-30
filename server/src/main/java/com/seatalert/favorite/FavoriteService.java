package com.seatalert.favorite;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.seatalert.course.CourseRepository;
import com.seatalert.device.DeviceRepository;

@Service
public class FavoriteService {

	private final DeviceRepository deviceRepository;
	private final FavoriteRepository favoriteRepository;
	private final CourseRepository courseRepository;
	private final Duration restAfter;

	public FavoriteService(DeviceRepository deviceRepository, FavoriteRepository favoriteRepository,
			CourseRepository courseRepository, @Value("${seat-alert.check-interval}") Duration checkInterval) {
		this.deviceRepository = deviceRepository;
		this.favoriteRepository = favoriteRepository;
		this.courseRepository = courseRepository;
		// 하트를 뺐다가 바로 다시 누른 것은 쉰 것으로 보지 않게, 확인하는 간격보다 1분 더 기다린다.
		this.restAfter = checkInterval.plusMinutes(1);
	}

	@Transactional(readOnly = true)
	public List<Long> list(String token) {
		return deviceRepository.findByToken(token)
				.map(device -> favoriteRepository.findCourseIds(device.getId()))
				.orElse(List.of());
	}

	public long count(Long courseId) {
		return favoriteRepository.countByCourseId(courseId);
	}

	// 기기는 처음 찜할 때 저장한다. 구경만 하고 간 기기는 남기지 않는다.
	// 중간에 실패하면 기기를 저장한 것까지 모두 없던 일이 된다(@Transactional).
	@Transactional
	public void add(String token, Long courseId) {
		Long deviceId = deviceRepository.getOrCreateId(token);

		if (!courseRepository.existsById(courseId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "없는 과목이에요");
		}
		// 아무도 찜하지 않은 동안에는 여석을 확인하지 않는다. 그 전의 숫자와 비교하면 예전에 난 자리를 방금 난 자리로 착각한다.
		if (favoriteRepository.countByCourseId(courseId) == 0) {
			courseRepository.markOutdated(courseId, Instant.now().minus(restAfter));
		}
		favoriteRepository.addIfAbsent(deviceId, courseId);
	}

	@Transactional
	public void remove(String token, Long courseId) {
		deviceRepository.findByToken(token).ifPresent(device -> {
			int removed = favoriteRepository.remove(device.getId(), courseId);
			if (removed > 0 && favoriteRepository.countByCourseId(courseId) == 0) {
				courseRepository.markUnwatched(courseId, Instant.now());
			}
		});
	}
}
