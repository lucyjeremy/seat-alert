-- 여석 확인을 이번에 누가 맡았는지 적어두는 표. 줄이 하나만 있다.
-- 서버가 두 대면 먼저 적은 쪽만 확인하고, 다른 쪽은 이번 차례를 건너뛴다.
create table check_lock (
    id           int         not null primary key,
    locked_until datetime(6) not null, -- 이 시각까지는 다른 서버가 확인하지 않는다
    constraint ck_check_lock_one_row check (id = 1)
);

insert into check_lock (id, locked_until) values (1, '2026-01-01 00:00:00');
