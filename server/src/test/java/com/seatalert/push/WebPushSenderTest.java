package com.seatalert.push;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.seatalert.push.PushSender.Result;
import com.sun.net.httpserver.HttpServer;

// 구글이나 애플 대신 이 컴퓨터에 가짜 알림 서버를 켜고, 진짜로 잠그고 서명해서 보내 본다.
class WebPushSenderTest {

	private final AtomicInteger now = new AtomicInteger();
	private final AtomicInteger mostAtOnce = new AtomicInteger();
	private final Map<String, Integer> received = new ConcurrentHashMap<>(); // 주소별로 받은 횟수
	private final Map<String, List<Integer>> answers = new ConcurrentHashMap<>(); // 주소별로 차례대로 할 답

	private volatile Duration answerDelay = Duration.ofMillis(30); // 가짜 회사가 답하기까지 걸리는 시간
	private HttpServer server;
	private WebPushSender sender;
	private String phoneKey;

	@BeforeEach
	void setUp() throws Exception {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
		server.createContext("/", exchange -> {
			mostAtOnce.accumulateAndGet(now.incrementAndGet(), Math::max);
			String path = exchange.getRequestURI().getPath();
			int count = received.merge(path, 1, Integer::sum);
			exchange.getRequestBody().readAllBytes();
			pause();
			now.decrementAndGet();
			List<Integer> planned = answers.getOrDefault(path, List.of(201));
			exchange.sendResponseHeaders(planned.get(Math.min(count, planned.size()) - 1), -1);
			exchange.close();
		});
		server.start();

		sender = createSender(Duration.ofMinutes(1));
		phoneKey = encodePublic(createKeys());
	}

	private static WebPushSender createSender(Duration maxWait) throws Exception {
		KeyPair keys = createKeys();
		return new WebPushSender(encodePublic(keys), encodePrivate(keys), "https://example.com", maxWait);
	}

	@AfterEach
	void tearDown() {
		server.stop(0);
	}

	@Test
	void 많은_기기에_보낼_때도_정한_수만큼씩만_보내고_한_번씩_간다() throws Exception {
		List<Future<Result>> results = new ArrayList<>();
		try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
			for (int i = 0; i < 300; i++) {
				String path = "/phone" + i;
				results.add(executor.submit(() -> send(path)));
			}
		}

		assertThat(results).allSatisfy(result -> assertThat(result.resultNow()).isEqualTo(Result.SENT));
		assertThat(received).hasSize(300).allSatisfy((path, count) -> assertThat(count).isEqualTo(1));
		assertThat(mostAtOnce.get()).isBetween(2, WebPushSender.MAX_AT_ONCE);
	}

	@Test
	void 저쪽_서버가_잠깐_아프면_한_번만_더_보낸다() {
		answers.put("/busy", List.of(503, 201));
		answers.put("/down", List.of(500, 500, 201));

		assertThat(send("/busy")).isEqualTo(Result.SENT);
		assertThat(send("/down")).isEqualTo(Result.FAILED);
		assertThat(received).containsEntry("/busy", 2).containsEntry("/down", 2);
	}

	@Test
	void 회사가_답을_안_해서_줄이_길어지면_오래_기다리지_않고_포기한다() throws Exception {
		answerDelay = Duration.ofSeconds(2);
		sender = createSender(Duration.ofMillis(300));

		List<Future<Result>> results = new ArrayList<>();
		try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
			for (int i = 0; i < WebPushSender.MAX_AT_ONCE + 5; i++) {
				String path = "/phone" + i;
				results.add(executor.submit(() -> send(path)));
			}
		}

		assertThat(results).filteredOn(result -> result.resultNow() == Result.FAILED).hasSize(5);
		assertThat(received).hasSize(WebPushSender.MAX_AT_ONCE);
	}

	@Test
	void 없어진_주소와_거절당한_알림은_다시_보내지_않는다() {
		answers.put("/gone", List.of(410));
		answers.put("/refused", List.of(403));

		assertThat(send("/gone")).isEqualTo(Result.GONE);
		assertThat(send("/refused")).isEqualTo(Result.FAILED);
		assertThat(received).containsEntry("/gone", 1).containsEntry("/refused", 1);
	}

	private Result send(String path) {
		String address = "http://127.0.0.1:" + server.getAddress().getPort() + path;
		String auth = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[16]);
		return sender.send(new PushSubscription(1L, address, phoneKey, auth), new PushMessage("seat-1", "{}"));
	}

	private void pause() throws IOException {
		try {
			Thread.sleep(answerDelay);
		}
		catch (InterruptedException e) {
			throw new IOException(e);
		}
	}

	private static KeyPair createKeys() throws Exception {
		KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
		generator.initialize(new ECGenParameterSpec("secp256r1"));
		return generator.generateKeyPair();
	}

	private static String encodePublic(KeyPair keys) {
		var point = ((ECPublicKey) keys.getPublic()).getW();
		byte[] bytes = new byte[65];
		bytes[0] = 4;
		copyTo(point.getAffineX().toByteArray(), bytes, 1);
		copyTo(point.getAffineY().toByteArray(), bytes, 33);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

	private static String encodePrivate(KeyPair keys) {
		byte[] bytes = new byte[32];
		copyTo(((ECPrivateKey) keys.getPrivate()).getS().toByteArray(), bytes, 0);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

	// 숫자를 정확히 32바이트로 맞춰 넣는다. 자바가 준 배열은 앞에 0이 하나 더 붙거나 짧을 수 있다.
	private static void copyTo(byte[] number, byte[] target, int start) {
		int length = Math.min(number.length, 32);
		System.arraycopy(number, number.length - length, target, start + 32 - length, length);
	}
}
