package com.seatalert.push;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;

import com.seatalert.push.PushSender.Result;
import com.seatalert.stats.DailyStatRepository;

// 알림을 뒤에서 보내는지만 본다. 누구에게 보내는지는 SeatAlertTest에서 본다.
@Timeout(10)
class SeatAlerterTest {

	private static final String SLOW = "https://fcm.googleapis.com/fcm/send/slow";
	private static final String FAST = "https://web.push.apple.com/fast";

	private final AlertPlanner planner = mock(AlertPlanner.class);
	private final PushSubscriptionRepository subscriptions = mock(PushSubscriptionRepository.class);
	private final DailyStatRepository stats = mock(DailyStatRepository.class);
	private final PushSender pushSender = mock(PushSender.class);
	private final CountDownLatch answer = new CountDownLatch(1); // 0이 되면 느린 회사가 답한다

	private final SeatAlerter alerter = new SeatAlerter(planner, subscriptions, stats, pushSender);

	@AfterEach
	void tearDown() {
		answer.countDown();
	}

	@Test
	void 답이_없는_회사가_있어도_기다리지_않고_다음_알림을_보낸다() throws Exception {
		SeatAlert slow = alertTo(SLOW);
		SeatAlert fast = alertTo(FAST);
		when(pushSender.send(eq(slow.subscription()), any())).then(_ -> {
			answer.await();
			return Result.SENT;
		});
		when(pushSender.send(eq(fast.subscription()), any())).thenReturn(Result.SENT);
		when(planner.plan(any(), any())).thenReturn(List.of(slow)).thenReturn(List.of(fast));

		// 느린 회사는 아직 답하지 않았다. 답을 기다리면 여기서 멈춰서 시험이 시간 안에 안 끝난다.
		assertThat(alerter.alert(List.of(), Map.of())).isEqualTo(1);
		assertThat(alerter.alert(List.of(), Map.of())).isEqualTo(1);
		verify(stats, timeout(5_000)).addAlerts(any(), eq(1), eq(0));

		answer.countDown();
		verify(stats, timeout(5_000).times(2)).addAlerts(any(), eq(1), eq(0));
	}

	@Test
	void 보낼_것이_없으면_아무것도_하지_않는다() {
		when(planner.plan(any(), any())).thenReturn(List.of());

		assertThat(alerter.alert(List.of(), Map.of())).isZero();
		verify(stats, after(200).never()).addAlerts(any(), anyInt(), anyInt());
	}

	@Test
	void 누구에게_보낼지_정하지_못하면_부른_쪽에_알려준다() {
		when(planner.plan(any(), any())).thenThrow(new IllegalStateException("DB가 막힘"));

		assertThatThrownBy(() -> alerter.alert(List.of(), Map.of())).hasMessage("DB가 막힘");
		verify(pushSender, never()).send(any(), any());
	}

	@Test
	void 서버를_끌_때_보내던_알림은_마저_보낸다() throws Exception {
		SeatAlert slow = alertTo(SLOW);
		when(pushSender.send(any(), any())).then(_ -> {
			answer.await();
			return Result.GONE;
		});
		when(planner.plan(any(), any())).thenReturn(List.of(slow));
		alerter.alert(List.of(), Map.of());

		// 스프링이 꺼질 때처럼 닫는다.
		var context = new AnnotationConfigApplicationContext();
		context.registerBean(SeatAlerter.class, () -> alerter);
		context.refresh();
		Thread shutdown = Thread.startVirtualThread(context::close);
		shutdown.join(300);
		assertThat(shutdown.isAlive()).isTrue(); // 답을 기다리는 중이다

		answer.countDown();
		shutdown.join();
		verify(subscriptions).removeGone(any(), eq(SLOW));
		verify(stats).addAlerts(any(), eq(0), eq(0));
	}

	private static SeatAlert alertTo(String endpoint) {
		return new SeatAlert(new PushSubscription(1L, endpoint, "", ""), new PushMessage("seat-1", "{}"));
	}
}
