-- 로그인 대신 쓰는 기기 번호. 무작위 번호라서 누구인지는 알 수 없다.
create table device (
    id    bigint      not null auto_increment primary key,
    token varchar(36) not null,
    constraint uk_device_token unique (token)
);

-- 한 줄이 '이 기기가 이 분반을 찜했다'는 뜻이다. 같은 찜은 두 번 저장되지 않는다.
create table favorite (
    id        bigint not null auto_increment primary key,
    device_id bigint not null,
    course_id bigint not null,
    constraint uk_favorite_device_course unique (device_id, course_id),
    constraint fk_favorite_device foreign key (device_id) references device (id),
    constraint fk_favorite_course foreign key (course_id) references course (id)
);
