-- 조건이 있는 날에 이미 알린 찜. waiting이 true일 때만 뜻이 있고, 조건 없는 날이 되면 한 번 더 알린다.
alter table favorite add column alerted boolean not null default false;
