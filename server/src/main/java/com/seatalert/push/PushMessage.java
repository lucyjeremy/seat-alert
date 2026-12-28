package com.seatalert.push;

// 알림 하나. topic이 같은 알림이 아직 전달되지 않고 쌓여 있으면 새 것으로 바뀐다.
record PushMessage(String topic, String json) {
}
