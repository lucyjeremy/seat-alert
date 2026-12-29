-- 관리자 화면에 보여줄 하루 치 숫자. 날짜는 한국 날짜이고, 하루에 한 줄이다.
create table daily_stat (
    stat_date     date not null primary key,
    checks        int  not null, -- 여석을 확인한 횟수
    failed_checks int  not null, -- 그중 한 과목이라도 못 읽은 횟수
    alerts_sent   int  not null,
    alerts_failed int  not null
);
