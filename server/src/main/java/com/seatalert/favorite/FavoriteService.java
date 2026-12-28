package com.seatalert.favorite;

import java.util.List;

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

	public FavoriteService(DeviceRepository deviceRepository, FavoriteRepository favoriteRepository,
			CourseRepository courseRepository) {
		this.deviceRepository = deviceRepository;
		this.favoriteRepository = favoriteRepository;
		this.courseRepository = courseRepository;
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
		favoriteRepository.addIfAbsent(deviceId, courseId);
	}

	@Transactional
	public void remove(String token, Long courseId) {
		deviceRepository.findByToken(token)
				.ifPresent(device -> favoriteRepository.remove(device.getId(), courseId));
	}
}
