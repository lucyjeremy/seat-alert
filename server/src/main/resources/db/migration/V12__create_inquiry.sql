-- 문의와 신고. 누가 썼는지는 기기로만 알 수 있다.
create table inquiry (
    id          bigint        not null auto_increment primary key,
    device_id   bigint        not null,
    kind        varchar(20)   not null, -- NO_ALERT: 알림이 안 왔어요, WRONG_ALERT: 잘못 왔어요, OTHER: 그 밖에
    content     varchar(1000) not null,
    browser     varchar(300)  null,     -- 원인을 찾는 데 쓰는 브라우저 이름
    created_at  datetime(6)   not null,
    answer      varchar(1000) null,     -- 비어 있으면 아직 답변을 안 했다는 뜻이다
    answered_at datetime(6)   null,
    constraint fk_inquiry_device foreign key (device_id) references device (id) on delete cascade
);

create index ix_inquiry_created on inquiry (created_at);

-- 문의에 붙인 사진. 목록을 볼 때 큰 사진까지 읽지 않게 따로 둔다.
create table inquiry_photo (
    inquiry_id bigint      not null primary key,
    type       varchar(20) not null,
    data       mediumblob  not null, -- 16MB까지 들어간다
    constraint fk_inquiry_photo_inquiry foreign key (inquiry_id) references inquiry (id) on delete cascade
);

-- 새 문의가 오면 알림을 받을 관리자 기기
create table admin_device (
    device_id bigint not null primary key,
    constraint fk_admin_device_device foreign key (device_id) references device (id) on delete cascade
);
