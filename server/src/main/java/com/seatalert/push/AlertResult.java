package com.seatalert.push;

// 알림을 보낸 결과. 없어진 주소로 가서 지운 것은 어느 쪽에도 넣지 않는다.
public record AlertResult(int sent, int failed) {

	public static final AlertResult NONE = new AlertResult(0, 0);
}
