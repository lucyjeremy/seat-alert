-- 신청 기간이 아닐 때 자리가 나서 아직 못 알린 찜. 신청할 수 있게 됐을 때 자리가 남아 있으면 한 번 알리고 false로 돌린다.
alter table favorite add column waiting boolean not null default false;
create index ix_favorite_waiting on favorite (waiting);

-- 아무도 찜하지 않아서 한동안 확인을 쉰 과목. 다시 확인할 때 쉬기 전의 여석과 비교하지 않는다.
alter table course add column seats_outdated boolean not null default false;

-- 마지막 한 명이 찜을 푼 시각. 하트를 뺐다가 바로 다시 누른 것은 쉰 것으로 치지 않으려고 적는다.
alter table course add column unwatched_at datetime(6) null;
