-- 지난 학기 과목. 새 학기로 바꿀 때 tools/semester가 옮겨 넣는다. 누가 찜했는지는 옮기지 않고 수만 남긴다.
create table course_archive (
    id        bigint       not null auto_increment primary key,
    semester  varchar(20)  not null, -- 예: 2026-2
    code      varchar(20)  not null,
    section   varchar(10)  not null,
    name      varchar(100) not null,
    category  varchar(30)  not null,
    professor varchar(50)  not null,
    schedule  varchar(200) not null,
    credits   int          not null,
    capacity  int          not null,
    favorites int          not null, -- 마지막에 찜하고 있던 기기 수
    constraint uk_course_archive unique (semester, code, section)
);

-- 지난 학기에 여석이 바뀐 기록
create table seat_history_archive (
    id                bigint      not null auto_increment primary key,
    course_archive_id bigint      not null,
    seats_before      int         not null,
    seats_after       int         not null,
    changed_at        datetime(6) not null,
    constraint fk_seat_history_archive_course foreign key (course_archive_id) references course_archive (id)
);
