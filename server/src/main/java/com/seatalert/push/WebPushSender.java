package com.seatalert.push;

import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.GeneralSecurityException;
import java.security.Security;
import java.time.Duration;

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

	private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
	private final String publicKey;
	private final PushService pushService; // 열쇠가 없으면 null

	WebPushSender(@Value("${seat-alert.push.public-key}") String publicKey,
			@Value("${seat-alert.push.private-key}") String privateKey,
			@Value("${seat-alert.push.subject}") String subject) throws GeneralSecurityException {
		this.publicKey = publicKey;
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
		try {
			HttpResponse<String> response = httpClient.send(createRequest(subscription, message),
					HttpResponse.BodyHandlers.ofString());
			int status = response.statusCode();
			if (status >= 200 && status < 300) {
				return Result.SENT;
			}
			if (status == 404 || status == 410) {
				return Result.GONE;
			}
			log.warn("알림을 보내지 못했어요: {} {}", status, response.body());
			return Result.FAILED;
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			return Result.FAILED;
		}
		catch (Exception e) {
			log.warn("알림을 보내지 못했어요: {}", e.toString());
			return Result.FAILED;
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
