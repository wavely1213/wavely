-- 다른 팀 결과 확인(D-105) 요청 수를 따로 센다 — kfl-sync 가 우리 경기 30분 확인(D-104)의 '오늘 요청 수'에서 이 몫을 뺀다.
-- (D-105 리뷰: 같이 세면 다른 팀 확인이 많은 날 우리 경기 확인이 일찍 3시간 간격으로 떨어짐.) req_day 가 바뀌면 req_count 와 함께 0 부터.
-- 순서: 이 마이그레이션 → kfl-sync v4 배포 (v4 가 이 칸을 쓴다. 칸이 없으면 실행 상태 저장이 실패한다)
-- 되돌리기: alter table public.kfl_sync_state drop column poll_count;
alter table public.kfl_sync_state add column poll_count integer not null default 0 check (poll_count >= 0);
