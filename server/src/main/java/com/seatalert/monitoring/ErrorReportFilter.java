package com.seatalert.monitoring;

import java.time.Instant;
import java.util.List;
import java.util.regex.Pattern;

import org.springframework.stereotype.Component;

import io.sentry.Hint;
import io.sentry.SentryEvent;
import io.sentry.SentryOptions;
import io.sentry.protocol.Message;
import io.sentry.protocol.Request;
import io.sentry.protocol.SentryException;

// 서버에서 난 오류를 Sentry(오류를 모아주는 서비스)로 보내기 직전에 거친다.
// 기기 번호나 알림 주소처럼 남에게 넘기면 안 되는 것을 지우고, 너무 많이 보내지 않게 한다.
@Component
class ErrorReportFilter implements SentryOptions.BeforeSendCallback {

	// 한 달에 받을 수 있는 5,000개를 하루 만에 다 쓰지 않게 한다. 넘친 오류도 서버 기록에는 남는다.
	static final int MAX_PER_HOUR = 20;

	private static final Pattern DEVICE_TOKEN = Pattern
			.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");
	// 어느 회사인지만 남기고 그 뒤를 가린다. 알림 주소는 뒷부분을 알면 누구나 그 기기를 가리킬 수 있다.
	private static final Pattern URL_PATH = Pattern.compile("(https?://[^/\\s\"'<>]+)/[^\\s\"'<>]*");

	private long hour;
	private int sentThisHour;

	// null을 돌려주면 보내지 않는다.
	@Override
	public SentryEvent execute(SentryEvent event, Hint hint) {
		if (!takeTurn(Instant.now())) {
			return null;
		}
		event.setUser(null);
		event.setBreadcrumbs(null); // 오류가 나기 전에 남긴 기록들
		event.setRequest(keepUrlOnly(event.getRequest()));

		Message message = event.getMessage();
		if (message != null) {
			message.setMessage(mask(message.getMessage()));
			message.setFormatted(mask(message.getFormatted()));
			List<String> params = message.getParams();
			message.setParams(params == null ? null : params.stream().map(ErrorReportFilter::mask).toList());
		}
		if (event.getExceptions() != null) {
			for (SentryException exception : event.getExceptions()) {
				exception.setValue(mask(exception.getValue()));
			}
		}
		return event;
	}

	synchronized boolean takeTurn(Instant now) {
		long currentHour = now.getEpochSecond() / 3600;
		if (currentHour != hour) {
			hour = currentHour;
			sentThisHour = 0;
		}
		sentThisHour++;
		return sentThisHour <= MAX_PER_HOUR;
	}

	// 쿠키, 헤더, 보낸 내용은 빼고 어느 주소에서 났는지만 남긴다.
	private static Request keepUrlOnly(Request request) {
		if (request == null) {
			return null;
		}
		Request kept = new Request();
		kept.setMethod(request.getMethod());
		kept.setUrl(request.getUrl());
		return kept;
	}

	static String mask(String text) {
		if (text == null) {
			return null;
		}
		String masked = DEVICE_TOKEN.matcher(text).replaceAll("(기기 번호)");
		return URL_PATH.matcher(masked).replaceAll("$1/(가림)");
	}
}
