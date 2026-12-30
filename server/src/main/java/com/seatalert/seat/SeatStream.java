package com.seatalert.seat;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicBoolean;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;

import jakarta.annotation.PostConstruct;
import tools.jackson.databind.json.JsonMapper;

// 열린 화면에 바뀐 여석을 바로 보낸다(SSE: 연결을 열어두고 서버가 필요할 때만 보내는 방식).
// 설계와 이렇게 한 까닭은 docs/live-seats.md에 있다.
@Component
class SeatStream {

	private static final Logger log = LoggerFactory.getLogger(SeatStream.class);

	private final CourseRepository courseRepository;
	private final JsonMapper jsonMapper;
	private final Duration pingInterval;
	private final Duration lifetime;

	// 연결할 수 있는 자리. 연결하면 하나 잡고 끝나면 돌려준다. 시험에서 남은 자리를 세어 본다.
	final Semaphore places;
	private final Set<Connection> connections = ConcurrentHashMap.newKeySet();
	private final AtomicBoolean errorLogged = new AtomicBoolean();

	// 과목별 마지막 여석. 확인할 때마다 새로 만들어 통째로 바꾼다. 켤 때 한 번 채우고 그다음은 publish()만 바꾼다.
	private volatile SeatUpdate latest = SeatUpdate.all(null, Map.of());

	private volatile boolean closed;
	private Thread pingThread;

	SeatStream(CourseRepository courseRepository, JsonMapper jsonMapper,
			@Value("${seat-alert.stream.max-connections}") int maxConnections,
			@Value("${seat-alert.stream.ping-interval}") Duration pingInterval,
			@Value("${seat-alert.stream.lifetime}") Duration lifetime) {
		this.courseRepository = courseRepository;
		this.jsonMapper = jsonMapper;
		this.places = new Semaphore(maxConnections);
		this.pingInterval = pingInterval;
		this.lifetime = lifetime;
	}

	@PostConstruct
	void start() {
		load();
		// @Scheduled는 쓰지 않는다. 스레드가 하나뿐이라 여석 확인이 길어지면 같이 멈춘다.
		pingThread = Thread.ofVirtual().name("seat-stream-ping").start(this::pingForever);
	}

	// 서버를 막 켰을 때는 DB에 남아 있는 여석으로 채운다. 어느 과목을 확인하는지는 첫 확인이 끝나야 안다.
	synchronized void load() {
		Map<Long, SeatResponse> seats = new LinkedHashMap<>();
		courseRepository.findCheckedSeats().forEach(seat -> seats.put(seat.id(),
				new SeatResponse(seat.id(), seat.seatsLeft(), seat.checkedAt(), false, false)));
		latest = SeatUpdate.all(null, Collections.unmodifiableMap(seats));
	}

	// 확인 한 번의 결과를 받아서 바뀐 것만 보낸다. seats는 이번에 읽은 여석이고, 못 읽은 과목은 빠져 있다.
	// courses에는 저장하기 전의 옛 숫자가 들어 있으니, 이번에 못 읽은 과목에만 쓴다.
	synchronized void publish(List<Course> courses, Map<Long, Integer> seats, Set<Long> unknown, Instant checkedAt) {
		Map<Long, SeatResponse> before = latest.seats();
		Map<Long, SeatResponse> after = new LinkedHashMap<>();
		// 이제 아무도 찜하지 않은 과목은 더 확인하지 않는다. 아래에서 지금 확인하는 과목만 덮어쓴다.
		before.forEach((id, seat) -> after.put(id,
				new SeatResponse(id, seat.seatsLeft(), seat.checkedAt(), false, false)));

		boolean allChecked = true;
		for (Course course : courses) {
			Long id = course.getId();
			Integer read = seats.get(id);
			boolean isUnknown = unknown.contains(id);
			if (read != null) {
				after.put(id, new SeatResponse(id, read, checkedAt, isUnknown, true));
				continue;
			}
			allChecked &= isUnknown;
			SeatResponse old = before.get(id);
			if (course.getSeatsCheckedAt() != null) {
				Instant readAt = old != null && old.checkedAt().isAfter(course.getSeatsCheckedAt()) ? old.checkedAt()
						: course.getSeatsCheckedAt();
				after.put(id, new SeatResponse(id, course.getSeatsLeft(), readAt, isUnknown, old != null && old.watched()));
			}
		}

		Map<Long, SeatResponse> changes = new LinkedHashMap<>();
		after.forEach((id, seat) -> {
			if (!seat.looksSame(before.get(id))) {
				changes.put(id, seat);
			}
		});

		// 바뀐 것이 없어도 확인한 시각은 늘 새것으로 둔다. 안 그러면 나중에 연결한 화면이 옛 시각을 받는다.
		latest = SeatUpdate.all(allChecked ? checkedAt : latest.checkedAt(), Collections.unmodifiableMap(after));
		if (!changes.isEmpty()) {
			sendToAll(SeatUpdate.changes(latest.checkedAt(), changes));
		}
	}

	boolean isWatched(Long courseId) {
		SeatResponse seat = latest.seats().get(courseId);
		return seat != null && seat.watched();
	}

	SeatUpdate latest() {
		return latest;
	}

	int countConnections() {
		return connections.size();
	}

	// 화면 하나를 연결한다. 자리가 없거나 서버를 끄는 중이면 비어 있다.
	Optional<SseEmitter> connect() throws IOException {
		if (!places.tryAcquire()) {
			return Optional.empty();
		}
		Connection connection = new Connection();
		SeatUpdate first = register(connection);
		if (first == null) {
			places.release();
			return Optional.empty();
		}
		try {
			// 첫 여석은 반드시 여기(요청을 받은 스레드)에서 먼저 넣는다.
			// 다른 스레드가 먼저 쓰면 Spring Security가 헤더를 쓰는 것과 겹쳐서 보안 헤더가 가끔 빠진다.
			// 서버가 다시 켜졌을 때 한꺼번에 몰려오지 않게, 다시 연결할 때까지의 시간은 화면마다 다르게 준다.
			connection.emitter.send(toEvent(first).reconnectTime(ThreadLocalRandom.current().nextLong(2_000, 10_000)));
			Thread.ofVirtual().name("seat-stream").start(connection::sendUntilEnd);
			return Optional.of(connection.emitter);
		}
		catch (IOException | RuntimeException e) {
			connection.leave();
			throw e;
		}
	}

	// publish()와 겹치지 않게 해서, 지금 여석을 받는 것과 그다음 변화를 받는 것 사이에 빠지는 것이 없게 한다.
	private synchronized SeatUpdate register(Connection connection) {
		if (closed) {
			return null;
		}
		connections.add(connection);
		return latest;
	}

	private SseEventBuilder toEvent(SeatUpdate update) {
		return SseEmitter.event().name(update.name()).data(update.toJson(jsonMapper));
	}

	private void sendToAll(SeatUpdate update) {
		connections.forEach(connection -> connection.mailbox.put(update));
	}

	private void pingForever() {
		try {
			while (!closed) {
				Thread.sleep(pingInterval);
				ping();
			}
		}
		catch (InterruptedException e) {
			// 서버를 끄는 중이다.
		}
	}

	// publish()와 겹치지 않게 한다. 옛 시각이 새 변화보다 나중에 들어가면 화면이 그만큼 옛것으로 안다.
	private synchronized void ping() {
		sendToAll(SeatUpdate.ping(latest.checkedAt()));
	}

	// 서버를 끌 때 연결을 먼저 닫는다. 안 그러면 열린 연결이 끝나기를 기다리느라 늦게 꺼진다.
	@EventListener(ContextClosedEvent.class)
	synchronized void close() {
		closed = true;
		pingThread.interrupt();
		connections.forEach(connection -> connection.mailbox.end());
	}

	private class Connection {

		private final SeatMailbox mailbox = new SeatMailbox();
		// 수명이 다하면 아래의 스레드가 스스로 닫는다. 이 시간 제한은 그게 안 됐을 때를 위한 것이라 1분 더 길다.
		private final SseEmitter emitter = new SseEmitter(lifetime.plusMinutes(1).toMillis());

		Connection() {
			emitter.onTimeout(emitter::complete);
			emitter.onCompletion(this::leave);
		}

		// 이 연결에 보내고 닫는 일은 이 스레드만 한다.
		private void sendUntilEnd() {
			long deadline = System.nanoTime() + lifetime.toNanos();
			try {
				SeatUpdate update;
				while ((update = mailbox.take(deadline)) != null) {
					emitter.send(toEvent(update));
				}
				emitter.complete();
			}
			catch (IOException | IllegalStateException e) {
				// 학생이 화면을 닫았다. 닫는 일은 톰캣이 한다.
			}
			catch (InterruptedException e) {
				emitter.complete();
			}
			catch (RuntimeException e) {
				if (errorLogged.compareAndSet(false, true)) {
					log.error("바뀐 여석을 열린 화면에 보내지 못했어요", e);
				}
				emitter.complete();
			}
			finally {
				leave();
			}
		}

		// 첫 쓰기 전에 끊긴 연결은 onCompletion이 안 불려서 양쪽에서 부른다. 자리는 먼저 뺀 쪽만 돌려준다.
		private void leave() {
			mailbox.end();
			if (connections.remove(this)) {
				places.release();
			}
		}
	}
}
