-- 공지. 내용은 에디터가 만든 HTML이라 화면에 그릴 때 위험한 코드를 걸러낸다.
create table notice (
    id         bigint       not null auto_increment primary key,
    title      varchar(100) not null,
    content    text         not null,
    created_at datetime(6)  not null,
    updated_at datetime(6)  not null
);
