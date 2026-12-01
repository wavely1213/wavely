-- 구단 유튜브 롱폼 → 구단영상 예약 실행 (D-101) — 3시간마다 → 1시간마다 (소유자 2026-12-01 "1시간 간격으로 바꿔줘").
-- 매시 47분 그대로 (kfl-video-sync 17분, kfl-sync 7/37분, instagram-sync 0/15/30/45분, matchday-poster-sync 4/19/34/49분과 겹치지 않게).
-- 같은 이름으로 cron.schedule 을 다시 부르면 그 예약의 주기와 명령을 바꾼다 (새 예약이 하나 더 생기지 않음).
-- YouTube Data API 비용: 실행 1번에 playlistItems 1~2 unit → 하루 최대 48 unit (하루 한도 10,000, kfl-video-sync 와 같은 키).
-- 되돌리기: 20261120110000_club_video_sync_cron.sql 을 다시 실행 ('47 */3 * * *').

select cron.schedule(
  'club-video-sync',
  '47 * * * *',
  $$
  select net.http_post(
    url := 'https://vunnzagbsrujdernvetl.supabase.co/functions/v1/club-video-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'club_video_sync_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
