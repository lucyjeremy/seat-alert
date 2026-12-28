-- 학년 1~4. 아직 고르지 않았으면 비어 있다.
alter table device add column grade int null;

-- 수강신청 기간. 시각은 한국 시각 그대로 적는다.
create table registration_period (
    id        bigint       not null auto_increment primary key,
    semester  varchar(20)  not null,
    name      varchar(50)  not null,
    starts_at datetime(6)  not null,
    ends_at   datetime(6)  not null, -- 이 시각이 되면 끝난 것으로 본다
    min_grade int          not null, -- 3, 4학년만이면 3과 4. 전체면 1과 4
    max_grade int          not null,
    alerts    boolean      not null, -- 이 기간에 알림을 보낼지
    note      varchar(200) null,     -- 화면과 알림에 같이 보여줄 조건
    constraint ck_registration_period_time check (starts_at < ends_at),
    constraint ck_registration_period_grade check (1 <= min_grade and min_grade <= max_grade and max_grade <= 4)
);
