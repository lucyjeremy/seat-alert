-- 학교 조회 화면에 있는 나머지 칸. 학교 화면처럼 적힌 것이 없으면 빈 글자다.
-- 신청 인원은 정원에서 여석을 빼면 나와서 따로 두지 않는다.
alter table course add column class_type varchar(30) not null default ''; -- 강의형태. 예: 대면, 원격(사이버)
alter table course add column area varchar(50) not null default ''; -- 교양의 분야나 영역. 예: 교선핵심1영역
alter table course add column level varchar(50) not null default ''; -- 이수단계. 예: 교양(3학점)
alter table course add column teaching_method varchar(50) not null default ''; -- 교수법. 예: PBL
alter table course add column language varchar(30) not null default ''; -- 강의언어. 한국어면 비어 있다
alter table course add column career_link varchar(30) not null default ''; -- 진로/산학연계
alter table course add column eligibility varchar(500) not null default ''; -- 수강자격
alter table course add column remarks varchar(1000) not null default ''; -- 수강유의사항
alter table course add column department varchar(100) not null default ''; -- 주관학과
alter table course add column pass_fail varchar(30) not null default ''; -- P/F
alter table course add column exchange_blocked varchar(30) not null default ''; -- 학점교류생수강불가
alter table course add column difficulty varchar(50) not null default ''; -- 과목 난이도
alter table course add column special_area1 varchar(50) not null default ''; -- 특성화영역 1~3
alter table course add column special_area2 varchar(50) not null default '';
alter table course add column special_area3 varchar(50) not null default '';
alter table course add column theory_hours double not null default 0; -- 학점/이론/실습의 이론
alter table course add column practice_hours double not null default 0; -- 학점/이론/실습의 실습
