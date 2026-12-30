package com.seatalert.seat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;

// 새로 읽은 여석을 바로 전 숫자와 비교해서 저장한다.
@Component
class SeatRecorder {

	private final CourseRepository courseRepository;
	private final SeatHistoryRepository seatHistoryRepository;

	SeatRecorder(CourseRepository courseRepository, SeatHistoryRepository seatHistoryRepository) {
		this.courseRepository = courseRepository;
		this.seatHistoryRepository = seatHistoryRepository;
	}

	// 방금 여석이 바뀐 과목만 돌려준다.
	@Transactional
	public List<SeatChange> save(Map<Long, Integer> newSeats) {
		if (newSeats.isEmpty()) {
			return List.of();
		}
		Instant now = Instant.now();
		List<SeatChange> changes = new ArrayList<>();

		for (Course course : courseRepository.findAllForUpdate(newSeats.keySet())) {
			boolean isFirstCheck = course.getSeatsCheckedAt() == null;
			boolean wasResting = course.isSeatsOutdated();
			int before = course.getSeatsLeft();
			int after = newSeats.get(course.getId());
			course.updateSeats(after, now);

			// 처음 읽은 과목은 비교할 앞의 숫자가 없다. 목록에 적혀 있던 숫자와 비교하면,
			// 원래 있던 자리를 방금 난 자리로 착각해서 가짜 알림이 나간다.
			if (isFirstCheck) {
				continue;
			}
			// 확인을 쉬는 동안 바뀐 것은 언제 바뀌었는지 모른다. 지금 여석만 기록에 남기고, 방금 바뀐 것으로 치지 않는다.
			// 자리가 있으면 숫자가 같아도 남긴다. 그사이에 다 찼다가 다시 났을 수도 있다.
			if (wasResting) {
				if (before != after || after > 0) {
					seatHistoryRepository.save(SeatHistory.restarted(course.getId(), after, now));
				}
				continue;
			}
			if (before == after) {
				continue;
			}
			seatHistoryRepository.save(new SeatHistory(course.getId(), before, after, now));
			changes.add(new SeatChange(course.getId(), course.getName(), course.getSection(), before, after));
		}
		return changes;
	}

	// 여석이 그대로인 과목은 확인한 시각만 한꺼번에 적는다.
	@Transactional
	public void saveCheckedAt(List<Long> courseIds) {
		if (!courseIds.isEmpty()) {
			courseRepository.updateCheckedAt(courseIds, Instant.now());
		}
	}
}
