-- 공개 데이터가 바뀌면 사이트 캐시를 바로 새로 만들게 한다 (D-105, 소유자 'A안' 2026-12-06).
-- 문제: 동기화 함수(연맹/인스타/영상/포스터)가 DB 를 고쳐도 사이트는 모른다. 오래 안 열린 쪽은 첫 방문자가 며칠 전 사본을 받는다
--       (Vercel 은 오래된 사본을 먼저 주고 뒤에서 새로 만든다. 2026-12-06 12:02 리그순위 5일 전 사본, 22:08 강원 실점 옛 값).
-- 방법: 공개 표 쓰기(행 트리거) → site_revalidate_queue 에 캐시 태그(src/lib/cache-tags.ts) → 1분마다 pg_cron 이 모아
--       사이트 POST /api/revalidate 로 한 번 보낸다(pg_net). 사이트는 그 태그를 바로 만료시켜(expire 0) 다음 방문자가 새 화면을 받는다.
--       동기화 함수, 관리자 저장, 손으로 고친 SQL 모두 같은 길 — 함수마다 따로 부르지 않는다.
-- 호출 확인: Vault 'site_revalidate_secret' = Vercel 환경변수 SITE_REVALIDATE_SECRET(서버 전용). 주소: Vault 'site_revalidate_url'.
--       둘 중 하나라도 없으면 보내지 않고 큐만 비운다 — 사이트 쪽(/api/revalidate)이 배포되기 전에도 이 마이그레이션은 안전하다.
-- 보낸 요청이 실패하면 그 태그는 버린다(재시도 없음). 그래도 cacheLife('minutes') 로 방문 뒤 1분 안에는 새로 바뀐다(지금과 같음).
-- 되돌리기: select cron.unschedule('site-revalidate'); select cron.unschedule('site-revalidate-log-trim'); 트리거 drop; drop function public.flush_site_revalidate(), public.queue_site_revalidate(); drop table public.site_revalidate_queue;

create table public.site_revalidate_queue (
  tag text primary key check (tag in (
    'club', 'history', 'alumni', 'players', 'staff', 'matches', 'standings', 'news', 'postings',
    'sponsors', 'content', 'content-items', 'crests', 'records'
  )),
  queued_at timestamptz not null default now()
);
-- 앱(anon/authenticated)은 읽지도 쓰지도 않는다 — 트리거 함수(security definer)와 예약 실행만
alter table public.site_revalidate_queue enable row level security;
revoke all on public.site_revalidate_queue from anon, authenticated;

-- 행 트리거: 인자 = 캐시 태그. 같은 태그는 한 줄(다음 비우기까지)
create or replace function public.queue_site_revalidate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.site_revalidate_queue (tag)
  select t from unnest(tg_argv) as t
  on conflict (tag) do nothing;
  return null;
end;
$$;
revoke all on function public.queue_site_revalidate() from public, anon, authenticated;

-- 공개 읽기(src/lib/data/db-source.ts)가 쓰는 표 → 태그 (src/lib/repo.ts 의 cacheTag 와 같게. 테스트: tests/site-revalidate.test.ts)
-- 넣기/지우기는 늘, 고치기는 updated_at/updated_by 말고 바뀐 칸이 있을 때만(같은 값 저장은 건너뜀).
-- kfl_games 는 30분마다 확인 시각을 고치므로 match_id(시즌 기록 뷰가 잇는 칸)가 바뀔 때만.
create trigger site_revalidate_ins_del after insert or delete on public.club_settings for each row execute function public.queue_site_revalidate('club');
create trigger site_revalidate_upd after update on public.club_settings for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('club');

create trigger site_revalidate_ins_del after insert or delete on public.history_items for each row execute function public.queue_site_revalidate('history');
create trigger site_revalidate_upd after update on public.history_items for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('history');

create trigger site_revalidate_ins_del after insert or delete on public.national_team_alumni for each row execute function public.queue_site_revalidate('alumni');
create trigger site_revalidate_upd after update on public.national_team_alumni for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('alumni');

create trigger site_revalidate_ins_del after insert or delete on public.players for each row execute function public.queue_site_revalidate('players');
create trigger site_revalidate_upd after update on public.players for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('players');

create trigger site_revalidate_ins_del after insert or delete on public.staff for each row execute function public.queue_site_revalidate('staff');
create trigger site_revalidate_upd after update on public.staff for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('staff');

-- 경기 상태(finished)는 골키퍼 시즌 기록 뷰(player_gk_season)도 바꾼다 → records 도
create trigger site_revalidate_ins_del after insert or delete on public.matches for each row execute function public.queue_site_revalidate('matches', 'records');
create trigger site_revalidate_upd after update on public.matches for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('matches', 'records');

create trigger site_revalidate_ins_del after insert or delete on public.standings for each row execute function public.queue_site_revalidate('standings');
create trigger site_revalidate_upd after update on public.standings for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('standings');

create trigger site_revalidate_ins_del after insert or delete on public.news_posts for each row execute function public.queue_site_revalidate('news');
create trigger site_revalidate_upd after update on public.news_posts for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('news');

create trigger site_revalidate_ins_del after insert or delete on public.postings for each row execute function public.queue_site_revalidate('postings');
create trigger site_revalidate_upd after update on public.postings for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('postings');

create trigger site_revalidate_ins_del after insert or delete on public.sponsors for each row execute function public.queue_site_revalidate('sponsors');
create trigger site_revalidate_upd after update on public.sponsors for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('sponsors');

create trigger site_revalidate_ins_del after insert or delete on public.site_content for each row execute function public.queue_site_revalidate('content');
create trigger site_revalidate_upd after update on public.site_content for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('content');

create trigger site_revalidate_ins_del after insert or delete on public.content_items for each row execute function public.queue_site_revalidate('content-items');
create trigger site_revalidate_upd after update on public.content_items for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('content-items');

create trigger site_revalidate_ins_del after insert or delete on public.team_crests for each row execute function public.queue_site_revalidate('crests');
create trigger site_revalidate_upd after update on public.team_crests for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('crests');

-- 연맹 기록(시즌 기록 뷰 player_season_stats, 골키퍼 player_gk_season, 대회 표)
create trigger site_revalidate_ins_del after insert or delete on public.kfl_leagues for each row execute function public.queue_site_revalidate('records');
create trigger site_revalidate_upd after update on public.kfl_leagues for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('records');

create trigger site_revalidate_ins_del after insert or delete on public.match_appearances for each row execute function public.queue_site_revalidate('records');
create trigger site_revalidate_upd after update on public.match_appearances for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('records');

create trigger site_revalidate_ins_del after insert or delete on public.match_gk_conceded for each row execute function public.queue_site_revalidate('records');
create trigger site_revalidate_upd after update on public.match_gk_conceded for each row
  when ((to_jsonb(old) - 'updated_at' - 'updated_by') is distinct from (to_jsonb(new) - 'updated_at' - 'updated_by')) execute function public.queue_site_revalidate('records');

create trigger site_revalidate_ins_del after insert or delete on public.kfl_games for each row execute function public.queue_site_revalidate('records');
create trigger site_revalidate_upd after update of match_id on public.kfl_games for each row
  when (old.match_id is distinct from new.match_id) execute function public.queue_site_revalidate('records');

-- 1분마다: 큐를 비우고(모은 태그) 설정이 있으면 사이트에 한 번 보낸다. 보낸 태그 수를 돌려준다(설정 없음/빈 큐 = 0)
create or replace function public.flush_site_revalidate()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_tags text[];
  v_url text;
  v_secret text;
begin
  with d as (delete from public.site_revalidate_queue returning tag)
  select coalesce(array_agg(d.tag order by d.tag), '{}') into v_tags from d;
  if cardinality(v_tags) = 0 then
    return 0;
  end if;
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'site_revalidate_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'site_revalidate_secret';
  if v_url is null or v_secret is null then
    return 0;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-revalidate-secret', v_secret),
    body := jsonb_build_object('tags', to_jsonb(v_tags)),
    timeout_milliseconds := 10000
  );
  return cardinality(v_tags);
end;
$$;
revoke all on function public.flush_site_revalidate() from public, anon, authenticated;

select cron.schedule('site-revalidate', '* * * * *', $$ select public.flush_site_revalidate() $$);
-- 1분 예약은 실행 기록(cron.job_run_details)이 하루 1,440줄 — 이 예약의 기록만 2일 지나면 지운다 (다른 예약 기록은 그대로)
select cron.schedule(
  'site-revalidate-log-trim',
  '23 4 * * *',
  $$ delete from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'site-revalidate') and end_time < now() - interval '2 days' $$
);
