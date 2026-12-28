-- 알림 전체를 멈추는 스위치. 줄이 하나만 있다.
create table alert_switch (
    id         int         not null primary key,
    stopped    boolean     not null,
    changed_at datetime(6) not null,
    constraint ck_alert_switch_one_row check (id = 1)
);

insert into alert_switch (id, stopped, changed_at) values (1, false, current_timestamp(6));
