-- 여석을 마지막으로 제대로 읽은 시각. 아직 읽은 적이 없으면 비어 있다.
alter table course add column seats_checked_at datetime(6) null;

-- 여석이 바뀔 때마다 한 줄씩 남긴다. 나중에 자리 기록 그래프에 쓴다.
create table seat_history (
    id           bigint      not null auto_increment primary key,
    course_id    bigint      not null,
    seats_before int         not null,
    seats_after  int         not null,
    changed_at   datetime(6) not null,
    constraint fk_seat_history_course foreign key (course_id) references course (id)
);
