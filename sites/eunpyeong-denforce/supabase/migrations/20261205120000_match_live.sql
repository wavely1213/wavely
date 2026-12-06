-- 경기 중 실시간 점수 (D-104) — 관리자 › 실시간 점수에서 경기장 휴대폰으로 넣는 지금 점수와 경기 구간.
-- 소유자 2026-12-05 "경기 중 실시간 스코어보드랑, 최종결과" — 점수 출처는 관리자 입력이 기본(source 'admin'),
-- 연맹 사이트에 실시간 자료가 있으면 자동(source 'kfl', 서버 함수가 서버 키로 쓴다)도.
-- 한 경기에 한 줄. 행은 모두 공개(홈페이지 점수판), 쓰기는 최고 관리자/관리자만(public.is_admin() — 미디어 제외).
-- 앱은 표에 직접 쓰지 않고 아래 함수 4개로만 쓴다 (모두 security invoker — 표 권한은 RLS 가 막고, 함수 첫 줄에서 is_admin() 을 한 번 더 본다):
--   admin_live_score   점수 +1/-1 — 한 문장으로 더한다(두 휴대폰이 동시에 눌러도 서로 덮지 않음). 0 아래, 99 위로 가지 않는다
--   admin_live_period  구간 (전반/하프타임/후반/연장/승부차기). 경기 종료(FT)는 결과 저장으로만
--   admin_live_finish  '경기 종료 — 결과로 저장' — matches 를 instagram-sync 와 같은 조건(아직 예정 + 점수 없음)일 때만 종료로. 이미 다른 결과면 덮지 않는다
--   admin_live_undo    되돌리기 — 위 저장 뒤 경기 행이 바뀌지 않았고 연맹 결과기록지 반영(kfl_games.applied_hash)이 없을 때만
-- 경기 종료(FT) 뒤에는 점수/구간을 바꾸지 않는다 (되돌리기 먼저). 결과가 이미 들어간 경기(status finished)도 점수/구간을 바꾸지 않는다.
-- 다시 실행해도 된다.

create table if not exists public.match_live (
  match_id uuid primary key references public.matches(id) on delete cascade,
  score_us smallint not null default 0 check (score_us between 0 and 99),
  score_them smallint not null default 0 check (score_them between 0 and 99),
  period text not null default '1H' check (period in ('1H', 'HT', '2H', 'ET', 'PK', 'FT')),
  source text not null default 'admin' check (source in ('admin', 'kfl')),
  updated_at timestamptz not null default now(),
  updated_by text
);

-- 수정 시각/수정자 (로그인 계정 ID, I-042). 서버 함수(서버 키)가 쓰면 auth.uid() 가 없어 넘긴 updated_by 가 남는다
drop trigger if exists match_live_audit on public.match_live;
create trigger match_live_audit before insert or update on public.match_live
  for each row execute function public.set_audit();

alter table public.match_live enable row level security;
revoke all on public.match_live from anon, authenticated;

drop policy if exists match_live_read on public.match_live;
drop policy if exists match_live_admin_insert on public.match_live;
drop policy if exists match_live_admin_update on public.match_live;
drop policy if exists match_live_admin_delete on public.match_live;
create policy match_live_read on public.match_live for select to anon, authenticated using (true);
create policy match_live_admin_insert on public.match_live for insert to authenticated with check (public.is_admin());
create policy match_live_admin_update on public.match_live for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy match_live_admin_delete on public.match_live for delete to authenticated using (public.is_admin());

grant select on public.match_live to anon, authenticated;
grant insert, update, delete on public.match_live to authenticated;

-- ── 점수 +1/-1 ── p_side 'us'(우리) / 'them'(상대), p_delta 1 / -1. 줄이 없으면 0:0 전반에서 시작
create or replace function public.admin_live_score(p_match_id uuid, p_side text, p_delta integer)
returns public.match_live
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_us integer;
  v_them integer;
  v_row public.match_live;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'not_admin',
      detail = '최고 관리자/관리자만 점수를 넣을 수 있습니다.';
  end if;
  if p_match_id is null or p_side is null or p_side not in ('us', 'them') or p_delta is null or p_delta not in (1, -1) then
    raise exception using errcode = '22023', message = 'bad_input',
      detail = '점수는 한 번에 1점씩만 바꿀 수 있습니다.';
  end if;

  -- 경기 줄을 먼저 잠근다(for key share): 결과로 저장/되돌리기(matches for update → 점수판)와 같은 순서.
  -- 안 잠그면 첫 점수판 줄 insert 뒤 FK 확인이 matches 를 잠그면서 거꾸로 된 순서로 서로 기다릴 수 있다(검토).
  select m.status into v_status from public.matches m where m.id = p_match_id for key share;
  if not found then
    raise exception using errcode = 'P0001', message = 'no_match', detail = '경기를 찾지 못했습니다.';
  end if;
  if v_status <> 'scheduled' then
    raise exception using errcode = 'P0001', message = 'match_finished', detail = '이미 결과가 들어간 경기입니다.';
  end if;

  v_us := case when p_side = 'us' then p_delta else 0 end;
  v_them := case when p_side = 'them' then p_delta else 0 end;
  -- 읽고-더하고-쓰기를 앱에서 하지 않는다: 같은 줄을 동시에 고치면 뒤 문장이 앞 문장의 결과에 더한다
  insert into public.match_live as l (match_id, score_us, score_them, source)
  values (p_match_id, greatest(0, v_us), greatest(0, v_them), 'admin')
  on conflict (match_id) do update
    set score_us = least(99, greatest(0, l.score_us + v_us)),
        score_them = least(99, greatest(0, l.score_them + v_them)),
        source = 'admin'
    where l.period <> 'FT'
  returning l.* into v_row;
  if not found then
    raise exception using errcode = 'P0001', message = 'live_finished', detail = '경기 종료로 저장한 경기입니다.';
  end if;
  return v_row;
end;
$$;
revoke execute on function public.admin_live_score(uuid, text, integer) from public, anon;
grant execute on function public.admin_live_score(uuid, text, integer) to authenticated;

-- ── 구간 ── 전반 1H / 하프타임 HT / 후반 2H / 연장 ET / 승부차기 PK. 경기 종료 FT 는 admin_live_finish 로만
create or replace function public.admin_live_period(p_match_id uuid, p_period text)
returns public.match_live
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_row public.match_live;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'not_admin',
      detail = '최고 관리자/관리자만 점수를 넣을 수 있습니다.';
  end if;
  if p_match_id is null or p_period is null or p_period not in ('1H', 'HT', '2H', 'ET', 'PK') then
    raise exception using errcode = '22023', message = 'bad_input',
      detail = '경기 종료는 결과로 저장 버튼으로만 바꿉니다.';
  end if;

  -- 경기 줄을 먼저 잠근다(for key share): 결과로 저장/되돌리기(matches for update → 점수판)와 같은 순서.
  -- 안 잠그면 첫 점수판 줄 insert 뒤 FK 확인이 matches 를 잠그면서 거꾸로 된 순서로 서로 기다릴 수 있다(검토).
  select m.status into v_status from public.matches m where m.id = p_match_id for key share;
  if not found then
    raise exception using errcode = 'P0001', message = 'no_match', detail = '경기를 찾지 못했습니다.';
  end if;
  if v_status <> 'scheduled' then
    raise exception using errcode = 'P0001', message = 'match_finished', detail = '이미 결과가 들어간 경기입니다.';
  end if;

  insert into public.match_live as l (match_id, period, source)
  values (p_match_id, p_period, 'admin')
  on conflict (match_id) do update
    set period = excluded.period,
        source = 'admin'
    where l.period <> 'FT'
  returning l.* into v_row;
  if not found then
    raise exception using errcode = 'P0001', message = 'live_finished', detail = '경기 종료로 저장한 경기입니다.';
  end if;
  return v_row;
end;
$$;
revoke execute on function public.admin_live_period(uuid, text) from public, anon;
grant execute on function public.admin_live_period(uuid, text) to authenticated;

-- ── 경기 종료 — 결과로 저장 ──
-- p_score_us/p_score_them: 관리자가 확인 단계에서 본 점수. 그 사이 다른 휴대폰이 점수를 바꿨으면 아무것도 쓰지 않는다('changed').
-- 결과 outcome: saved(경기결과로 저장) / same(이미 같은 결과 — 점수판만 종료) / conflict(이미 다른 결과 — 덮지 않고 점수판만 종료) / changed
-- us/them: saved/same/changed 는 점수판 점수, conflict 는 이미 들어간 결과. home: 우리 홈 경기인지(화면 문구를 홈:원정 순으로, BR-002)
-- 잠그는 순서는 경기 행 → 점수판 (admin_live_undo 와 같다)
create or replace function public.admin_live_finish(p_match_id uuid, p_score_us integer, p_score_them integer)
returns table (outcome text, us integer, them integer, home boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_match_us integer;
  v_match_them integer;
  v_home boolean;
  v_live public.match_live;
  v_outcome text;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'not_admin',
      detail = '최고 관리자/관리자만 결과를 저장할 수 있습니다.';
  end if;
  if p_match_id is null or p_score_us is null or p_score_them is null
     or p_score_us not between 0 and 99 or p_score_them not between 0 and 99 then
    raise exception using errcode = '22023', message = 'bad_input', detail = '점수는 0~99 입니다.';
  end if;

  select m.status, m.score_us, m.score_them, m.is_home into v_status, v_match_us, v_match_them, v_home
  from public.matches m where m.id = p_match_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'no_match', detail = '경기를 찾지 못했습니다.';
  end if;

  -- 점수를 한 번도 넣지 않은 경기(0:0 무승부)도 저장할 수 있게 줄을 만든 뒤 잠근다
  insert into public.match_live (match_id, source) values (p_match_id, 'admin') on conflict (match_id) do nothing;
  select l.* into v_live from public.match_live l where l.match_id = p_match_id for update;

  if v_live.score_us <> p_score_us or v_live.score_them <> p_score_them then
    return query select 'changed'::text, v_live.score_us::integer, v_live.score_them::integer, v_home;
    return;
  end if;

  -- instagram-sync 의 결과 넣기와 같은 조건: 아직 예정이고 점수가 없을 때만
  if v_status = 'scheduled' and v_match_us is null then
    update public.matches m
      set status = 'finished', score_us = v_live.score_us, score_them = v_live.score_them
      where m.id = p_match_id;
    v_outcome := 'saved';
  elsif v_match_us = v_live.score_us and v_match_them = v_live.score_them then
    v_outcome := 'same';
  else
    v_outcome := 'conflict';
  end if;

  -- 저장했으면 늘 점수판도 같은 트랜잭션에서 고친다 — 두 줄의 updated_at 이 같아야 되돌리기가 된다(admin_live_undo).
  -- 이미 종료인 점수판은 다시 쓰지 않는다 (겹쳐 누른 두 번째 저장이 첫 저장의 되돌리기를 막지 않게)
  if v_outcome = 'saved' or v_live.period <> 'FT' then
    update public.match_live l set period = 'FT', source = 'admin' where l.match_id = p_match_id;
  end if;

  if v_outcome = 'conflict' then
    return query select v_outcome, v_match_us, v_match_them, v_home;
  else
    return query select v_outcome, v_live.score_us::integer, v_live.score_them::integer, v_home;
  end if;
end;
$$;
revoke execute on function public.admin_live_finish(uuid, integer, integer) from public, anon;
grant execute on function public.admin_live_finish(uuid, integer, integer) to authenticated;

-- ── 되돌리기 ── 이 화면이 저장한 결과만 예정으로 되돌리고 점수판을 후반으로.
-- '이 화면이 저장했고 그 뒤 아무도 경기 행을 고치지 않음' = 경기 행과 점수판의 updated_at 이 같다 (admin_live_finish 가 한 트랜잭션에서
-- 둘 다 고쳐 now() 가 같다). 연맹/영상/포스터 동기화나 관리자 경기 폼이 그 경기를 고치면 달라져 되돌릴 수 없다.
-- 연맹 결과기록지가 반영된 경기(kfl_games.applied_hash)는 연맹 기록이 공식이라 되돌리지 않는다.
-- 점수판은 종료인데 경기가 예정(점수 없음)이면 점수판만 후반으로 다시 연다.
create or replace function public.admin_live_undo(p_match_id uuid)
returns public.match_live
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_match_us integer;
  v_match_them integer;
  v_updated timestamptz;
  v_live public.match_live;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'not_admin',
      detail = '최고 관리자/관리자만 되돌릴 수 있습니다.';
  end if;
  if p_match_id is null then
    raise exception using errcode = '22023', message = 'bad_input', detail = '경기가 없습니다.';
  end if;

  select m.status, m.score_us, m.score_them, m.updated_at into v_status, v_match_us, v_match_them, v_updated
  from public.matches m where m.id = p_match_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'no_match', detail = '경기를 찾지 못했습니다.';
  end if;
  select l.* into v_live from public.match_live l where l.match_id = p_match_id for update;

  -- 저장 뒤 관리자 경기 폼에서 '예정'으로 돌린 경기 — 결과가 없으니 점수판만 다시 연다
  if v_live.period = 'FT' and v_status = 'scheduled' then
    update public.match_live l set period = '2H', source = 'admin' where l.match_id = p_match_id
    returning l.* into v_live;
    return v_live;
  end if;

  if v_live.match_id is null
     or v_live.period <> 'FT'
     or v_status <> 'finished'
     or v_match_us is distinct from v_live.score_us::integer
     or v_match_them is distinct from v_live.score_them::integer
     or v_updated <> v_live.updated_at
     or exists (select 1 from public.kfl_games g where g.match_id = p_match_id and g.applied_hash is not null) then
    raise exception using errcode = 'P0001', message = 'undo_unavailable',
      detail = '그 뒤 경기 기록이 바뀌어 되돌릴 수 없습니다.';
  end if;

  update public.matches m set status = 'scheduled', score_us = null, score_them = null where m.id = p_match_id;
  update public.match_live l set period = '2H', source = 'admin' where l.match_id = p_match_id
  returning l.* into v_live;
  return v_live;
end;
$$;
revoke execute on function public.admin_live_undo(uuid) from public, anon;
grant execute on function public.admin_live_undo(uuid) to authenticated;
