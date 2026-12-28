-- 알림을 보낼 주소. 기기마다 하나만 저장한다.
-- p256dh와 auth는 그 기기만 알림을 읽을 수 있게 잠그는 데 쓴다.
create table push_subscription (
    id        bigint        not null auto_increment primary key,
    device_id bigint        not null,
    endpoint  varchar(1000) not null,
    p256dh    varchar(100)  not null,
    auth      varchar(50)   not null,
    constraint uk_push_subscription_device unique (device_id),
    constraint fk_push_subscription_device foreign key (device_id) references device (id)
);
