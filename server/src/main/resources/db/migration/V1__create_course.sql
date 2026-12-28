-- 한 줄이 '과목번호 + 분반' 하나다. 같은 과목도 분반마다 여석이 다르다.
create table course (
    id         bigint       not null auto_increment primary key,
    code       varchar(20)  not null,
    section    varchar(10)  not null,
    name       varchar(100) not null,
    category   varchar(30)  not null,
    professor  varchar(50)  not null,
    schedule   varchar(200) not null,
    credits    int          not null,
    capacity   int          not null,
    seats_left int          not null,
    constraint uk_course_code_section unique (code, section)
);
