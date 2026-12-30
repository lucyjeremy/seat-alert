package com.seatalert.seat;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

// 브라우저의 EventSource 대신 진짜 HTTP로 연결해서 받은 것을 모은다.
class StreamClient implements AutoCloseable {

	record Event(String name, JsonNode data, String retry) {

		// 이 과목의 여석. 들어 있지 않으면 null
		JsonNode seat(Long courseId) {
			for (JsonNode seat : data.path("seats")) {
				if (seat.get("courseId").asLong() == courseId) {
					return seat;
				}
			}
			return null;
		}
	}

	private static final HttpClient HTTP = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
	private static final JsonMapper JSON = JsonMapper.builder().build();

	final HttpResponse<InputStream> response;
	private final BlockingQueue<Event> events = new LinkedBlockingQueue<>();
	private final Thread reader;

	StreamClient(int port, String... headers) throws Exception {
		HttpRequest.Builder request = HttpRequest
				.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/seats/stream"))
				.timeout(Duration.ofSeconds(10));
		if (headers.length > 0) {
			request.headers(headers);
		}
		response = HTTP.send(request.build(), HttpResponse.BodyHandlers.ofInputStream());
		reader = Thread.ofVirtual().start(this::read);
	}

	private void read() {
		try (var lines = new BufferedReader(new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
			String name = null;
			String data = null;
			String retry = null;
			String line;
			while ((line = lines.readLine()) != null) {
				if (line.startsWith("event:")) {
					name = line.substring(6);
				}
				else if (line.startsWith("data:")) {
					data = line.substring(5);
				}
				else if (line.startsWith("retry:")) {
					retry = line.substring(6);
				}
				else if (line.isEmpty() && name != null) {
					events.add(new Event(name, JSON.readTree(data), retry));
					name = data = retry = null;
				}
			}
		}
		catch (IOException e) {
			// 연결이 끊겼다.
		}
	}

	// 이 이름의 것이 올 때까지 기다린다. 5초 안에 안 오면 null
	Event next(String name) throws InterruptedException {
		long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
		Event event;
		while ((event = events.poll(deadline - System.nanoTime(), TimeUnit.NANOSECONDS)) != null) {
			if (event.name().equals(name)) {
				return event;
			}
		}
		return null;
	}

	// 서버가 연결을 닫을 때까지 기다린다.
	boolean waitUntilClosed(Duration time) throws InterruptedException {
		return reader.join(time);
	}

	@Override
	public void close() {
		try {
			response.body().close();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
