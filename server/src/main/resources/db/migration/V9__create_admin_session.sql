-- 관리자가 로그인한 브라우저. 한 줄이 로그인 한 번이다.
-- 브라우저에 준 값을 그대로 두지 않고 되돌릴 수 없게 바꿔서 저장한다. DB를 누가 봐도 그걸로 로그인할 수 없다.
create table admin_session (
    id         bigint      not null auto_increment primary key,
    token_hash varchar(64) not null,
    expires_at datetime(6) not null,
    constraint uk_admin_session_token unique (token_hash)
);
