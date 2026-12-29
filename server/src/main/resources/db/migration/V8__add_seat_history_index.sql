-- 자리 기록 그래프는 과목 하나의 최근 기록만 찾는다. 기록이 많이 쌓여도 바로 찾게 색인(책 뒤의 찾아보기 같은 것)을 만든다.
create index ix_seat_history_course_changed on seat_history (course_id, changed_at);
