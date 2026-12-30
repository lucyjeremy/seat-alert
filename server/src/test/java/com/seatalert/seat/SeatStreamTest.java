package com.seatalert.seat;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.BooleanSupplier;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import com.seatalert.SeatAlertApplication;
import com.seatalert.course.Course;
import com.seatalert.course.CourseRepository;
import com.seatalert.favorite.FavoriteService;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import tools.jackson.databind.json.JsonMapper;

// 진짜 HTTP로 연결해서 화면이 받을 것을 그대로 받아 본다.
// 다른 연결에서도 보여야 해서 @Transactional을 쓰지 않고, 끝나면 직접 원래대로 돌린다.
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT,
		properties = { "seat-alert.stream.ping-interval=200ms", "seat-alert.stream.lifetime=4s" })
class SeatStreamTest {

	private static final String OUR_SCREEN = "https://yeoseok.vercel.app";

	@LocalServerPort
	private int port;

	@Value("${seat-alert.stream.max-connections}")
	private int maxConnections;

	@Autowired
	private SeatStream seatStream;

	@Autowired
	private SeatChecker seatChecker;

	@Autowired
	private FakeSeatSource fakeSeatSource;

	@Autowired
	private CourseRepository courseRepository;

	@Autowired
	private FavoriteService favoriteService;

	@Autowired
	private JsonMapper jsonMapper;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private final String phone = UUID.randomUUID().toString();
	private final ListAppender<ILoggingEvent> warnings = new ListAppender<>();
	private Course course; // 여석이 0인 과목. 아직 아무도 찜하지 않았다
	private Course other;

	@BeforeEach
	void setUp() throws InterruptedException {
		waitUntilAllPlacesAreBack(); // 앞의 테스트가 닫은 연결은 다음 신호 때 빠진다
		List<Course> courses = courseRepository.findAll().stream().filter(c -> c.getSeatsLeft() == 0).toList();
		course = courses.get(0);
		other = courses.get(1);
		seatStream.load(); // 앞의 테스트가 남긴 여석을 잊고 DB에서 다시 읽는다

		warnings.start();
		rootLogger().addAppender(warnings);
	}

	@AfterEach
	void tearDown() {
		rootLogger().detachAppender(warnings);
		fakeSeatSource.reset();
		jdbcTemplate.update("delete from favorite where device_id in (select id from device where token = ?)", phone);
		jdbcTemplate.update("delete from device where token = ?", phone);
		jdbcTemplate.update("delete from seat_history");
		jdbcTemplate.update("delete from daily_stat");
		jdbcTemplate.update("update course set seats_left = 0, seats_checked_at = null where id in (?, ?)",
				course.getId(), other.getId());
		seatChecker.check(); // 못 읽고 있던 기록도 지운다
	}

	private static ch.qos.logback.classic.Logger rootLogger() {
		return (ch.qos.logback.classic.Logger) LoggerFactory.getLogger(Logger.ROOT_LOGGER_NAME);
	}

	private List<String> readWarnings() {
		// 기록을 모으는 것이 정말 되고 있는지 먼저 본다. 안 모으고 있으면 늘 0줄이라 시험이 뜻이 없다.
		LoggerFactory.getLogger(SeatStreamTest.class).warn("기록 모으기 확인");
		assertThat(warnings.list).last().extracting(ILoggingEvent::getFormattedMessage).isEqualTo("기록 모으기 확인");
		warnings.list.removeLast();
		return List.copyOf(warnings.list).stream()
				.filter(event -> event.getLevel().isGreaterOrEqual(Level.WARN))
				.map(event -> event.getLoggerName() + ": " + event.getFormattedMessage())
				.toList();
	}

	private static void waitUntil(BooleanSupplier condition) throws InterruptedException {
		long deadline = System.nanoTime() + Duration.ofSeconds(8).toNanos();
		while (!condition.getAsBoolean() && System.nanoTime() < deadline) {
			Thread.sleep(20);
		}
		assertThat(condition.getAsBoolean()).isTrue();
	}

	// 화면이 모두 나갔고 자리도 딱 그만큼 돌아왔는지 본다. 덜 돌려주면 언젠가 꽉 차고, 더 돌려주면 한도가 없는 셈이 된다.
	private void waitUntilAllPlacesAreBack() throws InterruptedException {
		waitUntil(() -> seatStream.countConnections() == 0 && seatStream.places.availablePermits() >= maxConnections);
		Thread.sleep(100); // 두 번 돌려주는 것이 있으면 이 안에 드러난다
		assertThat(seatStream.places.availablePermits()).isEqualTo(maxConnections);
	}

	@Test
	void 찜한_과목의_여석이_바뀌면_확인_한_번으로_바로_보낸다() throws Exception {
		favoriteService.add(phone, course.getId());
		seatChecker.check();

		try (StreamClient screen = new StreamClient(port)) {
			StreamClient.Event all = screen.next("seats");
			assertThat(all.seat(course.getId()).get("seatsLeft").asInt()).isZero();
			assertThat(all.seat(course.getId()).get("watched").asBoolean()).isTrue();
			assertThat(all.data().get("checkedAt").isNull()).isFalse();
			assertThat(Integer.parseInt(all.retry())).isBetween(2_000, 10_000);

			fakeSeatSource.changeSeats(course.getId(), 3);
			seatChecker.check();

			StreamClient.Event changes = screen.next("changes");
			assertThat(changes.data().get("seats")).hasSize(1);
			assertThat(changes.seat(course.getId()).get("seatsLeft").asInt()).isEqualTo(3);
			assertThat(changes.seat(course.getId()).get("unknown").asBoolean()).isFalse();
			assertThat(changes.seat(course.getId()).get("checkedAt").asString())
					.isEqualTo(changes.data().get("checkedAt").asString());
		}
	}

	@Test
	void 서버를_막_켜면_DB에_남아_있는_여석부터_보낸다() throws Exception {
		Instant checkedAt = Instant.parse("2026-12-30T01:02:03Z");
		jdbcTemplate.update("update course set seats_left = 7, seats_checked_at = ? where id = ?",
				LocalDateTime.ofInstant(checkedAt, ZoneOffset.UTC), course.getId());
		SeatStream restarted = new SeatStream(courseRepository, jsonMapper, 1, Duration.ofSeconds(1), Duration.ofSeconds(1));
		restarted.start();
		try {
			SeatResponse seat = restarted.latest().seats().get(course.getId());
			assertThat(seat).isEqualTo(new SeatResponse(course.getId(), 7, checkedAt, false, false));
			assertThat(restarted.latest().checkedAt()).isNull(); // 켠 뒤로 아직 확인한 적이 없다
		}
		finally {
			restarted.close();
		}
	}

	@Test
	void 한_번도_못_읽은_과목은_보내지_않는다() throws Exception {
		favoriteService.add(phone, course.getId());
		fakeSeatSource.setFailing(true);
		seatChecker.check();

		try (StreamClient screen = new StreamClient(port)) {
			StreamClient.Event all = screen.next("seats");
			assertThat(all.seat(course.getId())).isNull();
			assertThat(all.data().get("checkedAt").isNull()).isTrue(); // 빠짐없이 확인한 적이 아직 없다
		}
	}

	@Test
	void 여석이_그대로면_아무것도_안_보내지만_확인한_시각은_늘_새것이다() throws Exception {
		Instant now = Instant.now();
		publish(Map.of(course.getId(), 5), Set.of(), now);

		try (StreamClient screen = new StreamClient(port)) {
			screen.next("seats");
			publish(Map.of(course.getId(), 5), Set.of(), now.plusSeconds(400));
			publish(Map.of(course.getId(), 4), Set.of(), now.plusSeconds(401));
			assertThat(screen.next("changes").seat(course.getId()).get("seatsLeft").asInt()).isEqualTo(4);
		}

		publish(Map.of(course.getId(), 4), Set.of(), now.plusSeconds(800));
		try (StreamClient late = new StreamClient(port)) {
			StreamClient.Event all = late.next("seats");
			assertThat(all.seat(course.getId()).get("checkedAt").asString()).isEqualTo(now.plusSeconds(800).toString());
			assertThat(late.next("ping").data().get("checkedAt").asString()).isEqualTo(now.plusSeconds(800).toString());
		}
	}

	@Test
	void 일부를_못_읽으면_확인한_시각이_멈추고_오래_못_읽으면_모른다고_보낸다() throws Exception {
		Instant now = Instant.now();
		publish(Map.of(course.getId(), 5, other.getId(), 2), Set.of(), now);
		jdbcTemplate.update("update course set seats_left = 2, seats_checked_at = ? where id = ?",
				LocalDateTime.ofInstant(now.minusSeconds(8), ZoneOffset.UTC), other.getId());

		try (StreamClient screen = new StreamClient(port)) {
			screen.next("seats");

			publish(Map.of(course.getId(), 5), Set.of(), now.plusSeconds(1));
			assertThat(screen.next("ping").data().get("checkedAt").asString()).isEqualTo(now.toString());

			publish(Map.of(course.getId(), 5), Set.of(other.getId()), now.plusSeconds(61));
			StreamClient.Event changes = screen.next("changes");
			assertThat(changes.data().get("seats")).hasSize(1);
			assertThat(changes.seat(other.getId()).get("unknown").asBoolean()).isTrue();
			assertThat(changes.seat(other.getId()).get("seatsLeft").asInt()).isEqualTo(2);
			assertThat(changes.seat(other.getId()).get("checkedAt").asString()).isEqualTo(now.toString());
			assertThat(changes.data().get("checkedAt").asString()).isEqualTo(now.plusSeconds(61).toString());
		}
	}

	@Test
	void 아무도_찜하지_않게_된_과목은_이제_확인하지_않는다고_한_번_보낸다() throws Exception {
		Instant now = Instant.now();
		publish(Map.of(course.getId(), 5), Set.of(), now);

		try (StreamClient screen = new StreamClient(port)) {
			screen.next("seats");
			seatStream.publish(List.of(), Map.of(), Set.of(), now.plusSeconds(1));
			seatStream.publish(List.of(), Map.of(), Set.of(), now.plusSeconds(2));

			StreamClient.Event changes = screen.next("changes");
			assertThat(changes.seat(course.getId()).get("watched").asBoolean()).isFalse();
			assertThat(changes.seat(course.getId()).get("checkedAt").asString()).isEqualTo(now.toString());
			assertThat(changes.data().get("checkedAt").asString()).isEqualTo(now.plusSeconds(1).toString());
		}
		assertThat(seatStream.isWatched(course.getId())).isFalse();
	}

	// 두 과목을 확인한 것처럼 한다. seats에 없는 과목은 이번에 못 읽은 것이다.
	private void publish(Map<Long, Integer> seats, Set<Long> unknown, Instant checkedAt) {
		List<Course> courses = new ArrayList<>(List.of(courseRepository.findById(course.getId()).orElseThrow()));
		if (seats.containsKey(other.getId()) || seatStream.isWatched(other.getId())) {
			courses.add(courseRepository.findById(other.getId()).orElseThrow());
		}
		seatStream.publish(courses, seats, unknown, checkedAt);
	}

	@Test
	void 중간에_갖고_있거나_압축하지_못하게_하고_보안_헤더를_빠뜨리지_않는다() throws Exception {
		List<Future<Map<String, List<String>>>> futures = new ArrayList<>();
		Callable<Map<String, List<String>>> connect = () -> {
			try (StreamClient screen = new StreamClient(port, "Accept-Encoding", "gzip")) {
				assertThat(screen.response.statusCode()).isEqualTo(200);
				return screen.response.headers().map();
			}
		};
		try (var executor = Executors.newFixedThreadPool(16)) {
			for (int i = 0; i < 600; i++) {
				futures.add(executor.submit(connect));
			}
		}
		for (Future<Map<String, List<String>>> future : futures) {
			assertThat(future.get()).containsEntry("cache-control", List.of("no-store, no-transform"))
					.containsEntry("x-content-type-options", List.of("nosniff"))
					.containsEntry("x-frame-options", List.of("DENY"))
					.containsEntry("content-type", List.of("text/event-stream"))
					.doesNotContainKeys("content-encoding", "set-cookie");
		}
		waitUntilAllPlacesAreBack();
		assertThat(readWarnings()).isEmpty();
	}

	@Test
	void 우리_화면에서만_연결할_수_있고_쿠키는_받지_않는다() throws Exception {
		try (StreamClient ours = new StreamClient(port, "Origin", OUR_SCREEN)) {
			assertThat(ours.response.statusCode()).isEqualTo(200);
			assertThat(ours.response.headers().firstValue("Access-Control-Allow-Origin")).contains(OUR_SCREEN);
			assertThat(ours.response.headers().firstValue("Access-Control-Allow-Credentials")).isEmpty();
		}
		try (StreamClient stranger = new StreamClient(port, "Origin", "https://example.com")) {
			assertThat(stranger.response.statusCode()).isEqualTo(403);
			assertThat(stranger.response.headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
		}
	}

	// 막지 않으면 30분짜리 연결이 열리고, 같은 통로를 쓰는 다음 요청이 그동안 멈춘다. (curl -I가 이 요청이다)
	@Test
	void 헤더만_묻는_요청에는_연결을_열지_않고_다음_요청이_멈추지_않는다() throws Exception {
		try (Socket socket = new Socket("127.0.0.1", port)) {
			socket.setSoTimeout(3_000);
			socket.getOutputStream().write(("HEAD /api/seats/stream HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n"
					+ "GET /api/seats HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n")
				.getBytes(StandardCharsets.US_ASCII));
			String answers = new String(socket.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
			assertThat(answers).startsWith("HTTP/1.1 405").contains("Allow: GET").contains("HTTP/1.1 200");
		}
		assertThat(seatStream.countConnections()).isZero();
	}

	@Test
	void 자리가_없으면_조용히_503으로_거절한다() throws Exception {
		int taken = seatStream.places.drainPermits();
		try (HttpClient http = HttpClient.newHttpClient()) {
			HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/seats/stream")).build();
			HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
			assertThat(response.statusCode()).isEqualTo(503);
			assertThat(response.headers().firstValue("Cache-Control")).contains("no-store, no-transform");
		}
		finally {
			seatStream.places.release(taken);
		}
		assertThat(readWarnings()).isEmpty();
	}

	@Test
	void 자리가_다_차면_더_받지_않고_하나가_나가면_다시_받는다() throws Exception {
		SeatStream small = new SeatStream(courseRepository, jsonMapper, 2, Duration.ofMillis(50), Duration.ofMillis(500));
		small.start();

		assertThat(small.connect()).isPresent();
		assertThat(small.connect()).isPresent();
		assertThat(small.connect()).isEmpty();

		// 톰캣까지 가지 못한 연결이라 onCompletion이 불리지 않는다. 그래도 수명이 다하면 자리를 돌려준다.
		waitUntil(() -> small.countConnections() == 0 && small.places.availablePermits() == 2);
		assertThat(small.connect()).isPresent();

		small.close();
		waitUntil(() -> small.countConnections() == 0);
		assertThat(small.connect()).isEmpty(); // 끄는 중에는 받지 않는다
	}

	@Test
	void 연결하자마자_끊어도_자리를_모두_돌려준다() throws Exception {
		byte[] request = "GET /api/seats/stream HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n".getBytes(StandardCharsets.US_ASCII);
		for (int i = 0; i < 300; i++) {
			try (Socket socket = new Socket("127.0.0.1", port)) {
				socket.setSoLinger(true, 0); // 인사 없이 바로 끊는다
				socket.getOutputStream().write(request);
				if (i % 3 == 0) {
					Thread.sleep(2);
				}
			}
		}
		waitUntilAllPlacesAreBack();
		assertThat(readWarnings()).isEmpty();
	}

	@Test
	void 받지_않는_화면이_있어도_확인과_다른_화면은_기다리지_않는다() throws Exception {
		// 과목이 2,000개면 한 번에 200KB쯤이라, 100번이면 안 받는 화면의 통로가 꽉 막히고도 남는다.
		List<Course> courses = new ArrayList<>();
		for (long id = 1; id <= 2000; id++) {
			Course each = new Course("DEMO", "001", "과목", "전공", "교수", "월 09:00", 3, 40, 0);
			ReflectionTestUtils.setField(each, "id", id);
			courses.add(each);
		}
		try (Socket stuck = new Socket()) {
			stuck.setReceiveBufferSize(1024);
			stuck.connect(new InetSocketAddress("127.0.0.1", port));
			stuck.getOutputStream()
					.write("GET /api/seats/stream HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
			waitUntil(() -> seatStream.countConnections() == 1);

			try (StreamClient screen = new StreamClient(port)) {
				screen.next("seats");
				long slowest = 0;
				for (int i = 1; i <= 100; i++) {
					Map<Long, Integer> seats = new HashMap<>();
					for (Course each : courses) {
						seats.put(each.getId(), i);
					}
					long start = System.nanoTime();
					seatStream.publish(courses, seats, Set.of(), Instant.now());
					assertThat(screen.next("changes").seat(1L).get("seatsLeft").asInt()).isEqualTo(i);
					slowest = Math.max(slowest, System.nanoTime() - start);
				}
				assertThat(Duration.ofNanos(slowest)).isLessThan(Duration.ofSeconds(1));
				assertThat(seatStream.countConnections()).isEqualTo(2); // 안 받는 화면도 아직 붙어 있다
			}
		}
	}

	@Test
	void 수명이_다하면_조용히_닫는다() throws Exception {
		try (StreamClient screen = new StreamClient(port)) {
			assertThat(screen.next("seats")).isNotNull();
			assertThat(screen.waitUntilClosed(Duration.ofSeconds(7))).isTrue();
		}
		waitUntilAllPlacesAreBack();
		assertThat(readWarnings()).isEmpty();
	}

	@Test
	void 서버를_끄면_연결을_먼저_닫고_바로_꺼진다() throws Exception {
		var context = new SpringApplication(SeatAlertApplication.class).run("--server.port=0",
				"--spring.datasource.url=jdbc:h2:mem:closing;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
				"--spring.datasource.username=sa", "--spring.datasource.password=");
		int otherPort = Integer.parseInt(context.getEnvironment().getProperty("local.server.port"));
		// 서버를 새로 켜면 기록 설정이 처음부터 다시 돼서, 모으는 것도 다시 붙인다.
		warnings.list.clear();
		warnings.start();
		rootLogger().addAppender(warnings);

		Set<StreamClient> screens = new HashSet<>();
		for (int i = 0; i < 20; i++) {
			screens.add(new StreamClient(otherPort));
		}
		long start = System.nanoTime();
		context.close();

		assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(5));
		for (StreamClient screen : screens) {
			assertThat(screen.waitUntilClosed(Duration.ofSeconds(2))).isTrue();
		}
		assertThat(readWarnings()).isEmpty();
	}
}
