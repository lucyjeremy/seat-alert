package com.seatalert.push;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpConnectTimeoutException;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.security.GeneralSecurityException;
import java.security.Security;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

import org.apache.http.Header;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.util.EntityUtils;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import nl.martijndwars.webpush.Encoding;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import nl.martijndwars.webpush.Urgency;

// 웹 푸시로 진짜 알림을 보낸다. 우리 서버가 구글이나 애플에 부탁하면, 거기서 폰으로 전달한다.
@Component
class WebPushSender implements PushSender {

	private static final Logger log = LoggerFactory.getLogger(WebPushSender.class);

	// 폰이 꺼져 있으면 이만큼만 기다렸다가 버린다. 한참 지난 자리 알림은 쓸모가 없다.
	private static final int KEEP_SECONDS = 10 * 60;

	// 알림 회사 하나에 한꺼번에 보내는 수. 1,000개를 한꺼번에 보냈더니 연결을 800개 넘게 만들다가 178개가 실패했다(docs/performance.md).
	static final int MAX_AT_ONCE = 50;
	private static final Duration RETRY_DELAY = Duration.ofSeconds(1);

	// 회사 하나가 답을 안 해서 줄이 길어지면 이만큼만 기다리고 포기한다. 한참 뒤에 보내면 이미 다 찬 자리를 알리게 된다.
	private final Duration maxWait;

	// 회사(구글, 애플)마다 자리가 50개인 대기표. 하나가 느려도 다른 회사로 가는 알림은 밀리지 않는다.
	private final Map<String, Semaphore> turnsByHost = new ConcurrentHashMap<>();
	private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
	private final String publicKey;
	private final PushService pushService; // 열쇠가 없으면 null

	WebPushSender(@Value("${seat-alert.push.public-key}") String publicKey,
			@Value("${seat-alert.push.private-key}") String privateKey,
			@Value("${seat-alert.push.subject}") String subject,
			@Value("${seat-alert.push.max-wait}") Duration maxWait) throws GeneralSecurityException {
		this.publicKey = publicKey;
		this.maxWait = maxWait;
		if (publicKey.isBlank() || privateKey.isBlank()) {
			this.pushService = null;
			log.warn("알림용 열쇠가 없어서 알림을 보내지 않아요. server/.env.example을 봐주세요.");
			return;
		}
		if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
			Security.addProvider(new BouncyCastleProvider());
		}
		this.pushService = new PushService(publicKey, privateKey, subject);
	}

	boolean isEnabled() {
		return pushService != null;
	}

	String getPublicKey() {
		return publicKey;
	}

	@Override
	public Result send(PushSubscription subscription, PushMessage message) {
		if (!isEnabled()) {
			return Result.FAILED;
		}
		long deadline = System.nanoTime() + maxWait.toNanos();
		try {
			Optional<Result> result = trySend(subscription, message, deadline);
			if (result.isEmpty()) {
				Thread.sleep(RETRY_DELAY);
				result = trySend(subscription, message, deadline);
			}
			return result.orElse(Result.FAILED);
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			return Result.FAILED;
		}
	}

	// 잠깐 막힌 것이라 다시 해볼 만하면 빈 값을 돌려준다.
	private Optional<Result> trySend(PushSubscription subscription, PushMessage message, long deadline)
			throws InterruptedException {
		Semaphore turns = turnsByHost.computeIfAbsent(URI.create(subscription.getEndpoint()).getHost(),
				host -> new Semaphore(MAX_AT_ONCE));
		if (!turns.tryAcquire(deadline - System.nanoTime(), TimeUnit.NANOSECONDS)) {
			log.warn("줄이 너무 길어서 알림을 보내지 못했어요");
			return Optional.of(Result.FAILED);
		}
		try {
			HttpResponse<String> response = httpClient.send(createRequest(subscription, message),
					HttpResponse.BodyHandlers.ofString());
			int status = response.statusCode();
			if (status >= 200 && status < 300) {
				return Optional.of(Result.SENT);
			}
			if (status == 404 || status == 410) {
				return Optional.of(Result.GONE);
			}
			log.warn("알림을 보내지 못했어요: {} {}", status, response.body());
			// 429는 너무 많이 보냈다는 뜻, 500번대는 저쪽 서버가 잠깐 아픈 것이다. 나머지는 다시 보내도 똑같다.
			return status == 429 || status >= 500 ? Optional.empty() : Optional.of(Result.FAILED);
		}
		catch (HttpTimeoutException e) {
			// 답만 늦었을 수 있다. 다시 보내면 같은 알림이 두 번 갈 수 있어서 그만둔다.
			log.warn("알림을 보냈는데 답이 없어요: {}", e.toString());
			return e instanceof HttpConnectTimeoutException ? Optional.empty() : Optional.of(Result.FAILED);
		}
		catch (IOException e) {
			log.warn("알림을 보내지 못했어요: {}", e.toString());
			return Optional.empty();
		}
		catch (InterruptedException e) {
			throw e;
		}
		catch (Exception e) {
			log.warn("알림을 만들지 못했어요: {}", e.toString());
			return Optional.of(Result.FAILED);
		}
		finally {
			turns.release();
		}
	}

	// 내용을 잠그고 서명하는 어려운 일은 라이브러리에 맡기고, 보내는 일만 자바 기본 기능으로 한다.
	// 라이브러리로 보내면 기다리는 시간에 제한이 없어서 하나가 멈추면 다 멈출 수 있다.
	private HttpRequest createRequest(PushSubscription subscription, PushMessage message) throws Exception {
		Notification notification = Notification.builder()
				.endpoint(subscription.getEndpoint())
				.userPublicKey(subscription.getP256dh())
				.userAuth(subscription.getAuth())
				.payload(message.json())
				.ttl(KEEP_SECONDS)
				.urgency(Urgency.HIGH)
				.topic(message.topic())
				.build();
		// 애플은 AES128GCM 방식만 받는다.
		HttpPost post = pushService.preparePost(notification, Encoding.AES128GCM);

		HttpRequest.Builder request = HttpRequest.newBuilder(post.getURI())
				.timeout(Duration.ofSeconds(10))
				.POST(HttpRequest.BodyPublishers.ofByteArray(EntityUtils.toByteArray(post.getEntity())));
		for (Header header : post.getAllHeaders()) {
			request.header(header.getName(), header.getValue());
		}
		return request.build();
	}
}
