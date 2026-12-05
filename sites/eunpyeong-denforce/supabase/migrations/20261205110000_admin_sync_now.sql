-- 관리자 '지금 동기화' (D-103) — 예약 실행(pg_cron)을 기다리지 않고 대시보드에서 서버 함수 5개를 바로 부른다.
-- 부르는 방법은 예약 실행과 똑같다 (net.http_post + Vault 호출 확인 값 헤더). 비밀 값은 이 함수 안에서만 꺼내고 돌려주지 않는다 —
-- 앱/Vercel 에는 비밀 값이 없다 (SECURITY_GUIDELINES 1). 주소, 비밀 값 이름, 시간 제한은 각 예약 실행 마이그레이션과 같은 값
-- (instagram-sync 20261023110000, matchday-poster-sync 20261114160000, kfl-sync 20261116100000, kfl-video-sync 20261114110000, club-video-sync 20261201100000).
-- 너무 자주 못 누르게 막는다: 서버 함수가 인스타그램/연맹/유튜브/드라이브에 요청한다 (막힘, YouTube API 하루 한도, 연맹 하루 요청 예산).
--   같은 작업은 60초에 한 번(cooldown), 모든 작업 합쳐 10분에 20번(cooldown_all). 겹쳐 누른 두 요청이 같이 통과하지 않게 잠근다.
-- 결과는 admin_sync_result 가 pg_net 응답(net._http_response, pg_net 이 6시간 뒤 지운다)에서 읽는다 — 이 표에 있는 요청 번호만.
-- 요청 기록 admin_sync_requests 는 앱에서 직접 읽고 쓰지 못한다 (두 함수로만). 상태 표(*_sync_state)는 관리자가 이미 RLS 로 읽는다.

create table public.admin_sync_requests (
  id bigserial primary key,
  job text not null check (job in ('instagram-sync', 'matchday-poster-sync', 'kfl-sync', 'kfl-video-sync', 'club-video-sync')),
  request_id bigint,
  requested_by uuid default auth.uid(),
  requested_at timestamptz not null default now()
);
create index admin_sync_requests_job_idx on public.admin_sync_requests (job, requested_at desc);

alter table public.admin_sync_requests enable row level security;
revoke all on public.admin_sync_requests from anon, authenticated;
revoke all on sequence public.admin_sync_requests_id_seq from anon, authenticated;

-- 요청 — 돌려주는 값은 pg_net 요청 번호(admin_sync_result 에 넘긴다)
create or replace function public.admin_sync_now(p_job text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret_name text;
  v_timeout integer;
  v_secret text;
  v_last timestamptz;
  v_recent integer;
  v_oldest timestamptz;
  v_request_id bigint;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'not_admin',
      detail = '최고 관리자/관리자만 동기화할 수 있습니다.';
  end if;

  -- 작업마다 고정 값 (예약 실행과 같다) — 앱이 주소나 비밀 값 이름을 정하지 못한다
  case p_job
    when 'instagram-sync' then
      v_url := 'https://vunnzagbsrujdernvetl.supabase.co/functions/v1/instagram-sync';
      v_secret_name := 'instagram_sync_secret';
      v_timeout := 120000;
    when 'matchday-poster-sync' then
      v_url := 'https://vunnzagbsrujdernvetl.supabase.co/functions/v1/matchday-poster-sync';
      v_secret_name := 'matchday_poster_sync_secret';
      v_timeout := 60000;
    when 'kfl-sync' then
      v_url := 'https://vunnzagbsrujdernvetl.supabase.co/functions/v1/kfl-sync';
      v_secret_name := 'kfl_sync_secret';
      v_timeout := 150000;
    when 'kfl-video-sync' then
      v_url := 'https://vunnzagbsrujdernvetl.supabase.co/functions/v1/kfl-video-sync';
      v_secret_name := 'kfl_video_sync_secret';
      v_timeout := 60000;
    when 'club-video-sync' then
      v_url := 'https://vunnzagbsrujdernvetl.supabase.co/functions/v1/club-video-sync';
      v_secret_name := 'club_video_sync_secret';
      v_timeout := 60000;
    else
      raise exception using errcode = '22023', message = 'unknown_job',
        detail = '알 수 없는 동기화 작업입니다.';
  end case;

  -- 겹쳐 누른 요청은 앞 요청이 끝날(커밋) 때까지 기다렸다가 아래 검사를 한다
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('public.admin_sync_now'));

  select max(r.requested_at) into v_last from public.admin_sync_requests r where r.job = p_job;
  if v_last is not null and v_last > now() - interval '60 seconds' then
    raise exception using errcode = 'P0001',
      message = format('cooldown %s', greatest(1, ceil(extract(epoch from (v_last + interval '60 seconds' - now()))))::integer),
      detail = '같은 작업은 1분에 한 번만 부를 수 있습니다.';
  end if;

  select count(*), min(r.requested_at) into v_recent, v_oldest
  from public.admin_sync_requests r
  where r.requested_at > now() - interval '10 minutes';
  if v_recent >= 20 then
    raise exception using errcode = 'P0001',
      message = format('cooldown_all %s', greatest(1, ceil(extract(epoch from (v_oldest + interval '10 minutes' - now()))))::integer),
      detail = '모든 작업을 합쳐 10분에 20번까지 부를 수 있습니다.';
  end if;

  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = v_secret_name;
  if v_secret is null then
    raise exception using errcode = 'P0001', message = 'no_secret',
      detail = format('Vault 에 %s 이(가) 없습니다.', v_secret_name);
  end if;

  v_request_id := net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := v_timeout
  );

  insert into public.admin_sync_requests (job, request_id) values (p_job, v_request_id);
  return v_request_id;
end;
$$;
revoke execute on function public.admin_sync_now(text) from public, anon;
grant execute on function public.admin_sync_now(text) to authenticated;

-- 결과 — 응답이 아직 없으면 done = false. 본문은 2000자까지 (서버 함수의 JSON 요약)
create or replace function public.admin_sync_result(p_request_id bigint)
returns table (done boolean, status_code integer, timed_out boolean, error_msg text, body text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'not_admin',
      detail = '최고 관리자/관리자만 동기화 결과를 볼 수 있습니다.';
  end if;

  -- 이 표에 있는 요청 번호만 (다른 pg_net 요청 응답은 읽지 않는다) — 없으면 빈 결과
  return query
    select h.id is not null, h.status_code, coalesce(h.timed_out, false), h.error_msg, left(h.content, 2000)
    from public.admin_sync_requests r
    left join net._http_response h on h.id = r.request_id
    where r.request_id = p_request_id
    limit 1;
end;
$$;
revoke execute on function public.admin_sync_result(bigint) from public, anon;
grant execute on function public.admin_sync_result(bigint) to authenticated;
