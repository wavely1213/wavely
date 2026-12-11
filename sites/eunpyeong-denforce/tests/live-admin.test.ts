// 관리자 › 실시간 점수 (D-104) — 구간 이름, 보일 경기, 점수 0~99, 결과 저장/되돌리기 판단, 문구, 마이그레이션 글 검사 — 실행: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { navGroupsFor } from "../src/config/admin-nav.ts";
import {
  applyLiveChange,
  canUndoFinish,
  clampScore,
  EMPTY_LIVE,
  finishDecision,
  finishMessage,
  homeAwayScore,
  isFinishOutcome,
  isLiveInputPeriod,
  isLiveSide,
  isScore,
  isScoreDelta,
  isUuid,
  LIVE_INPUT_PERIODS,
  LIVE_PERIOD_LABEL,
  LIVE_PERIODS,
  LIVE_SOURCE_LABEL,
  liveErrorMessage,
  liveTargets,
  liveUpdatedText,
  seoulDate,
  toAdminLive,
  type AdminLive,
  type LiveCandidate,
} from "../src/lib/admin/live.ts";

const SQL = readFileSync(new URL("../supabase/migrations/20261205120000_match_live.sql", import.meta.url), "utf8");
const H = 3600_000;
const ID = "6f1c2d3e-0000-4000-8000-000000000001";
// 2026-12-05 (토) 14:00 서울 = 05:00Z — 화성FS 전 (소유자가 19:00 에 본 경기)
const K = Date.parse("2026-12-05T05:00:00Z");
const live = (over: Partial<AdminLive> = {}): AdminLive => ({ ...EMPTY_LIVE, ...over });

type M = LiveCandidate & { id: string };
const match = (id: string, kickoff: string, over: Partial<M> = {}): M => ({ id, kickoff, status: "scheduled", hasLive: false, ...over });
const ids = (list: M[]) => list.map((m) => m.id);
/** 마이그레이션의 함수 본문 */
const fn = (name: string) => {
  const start = SQL.indexOf(`create or replace function public.${name}(`);
  assert.ok(start >= 0, name);
  return SQL.slice(start, SQL.indexOf("$$;", start));
};

test("구간 이름: 전반/하프타임/후반/연장/승부차기/경기 종료, 버튼은 경기 종료 빼고 5개", () => {
  assert.deepEqual([...LIVE_PERIODS], ["1H", "HT", "2H", "ET", "PK", "FT"]);
  assert.deepEqual(
    LIVE_PERIODS.map((p) => LIVE_PERIOD_LABEL[p]),
    ["전반", "하프타임", "후반", "연장", "승부차기", "경기 종료"],
  );
  assert.deepEqual([...LIVE_INPUT_PERIODS], ["1H", "HT", "2H", "ET", "PK"]);
  assert.deepEqual(LIVE_SOURCE_LABEL, { admin: "관리자 입력", kfl: "연맹 자동" });
});

test("인자 검사: uuid, 우리/상대, +1/-1, 버튼 구간, 0~99 정수", () => {
  assert.equal(isUuid(ID), true);
  for (const v of ["", "abc", `${ID} `, `${ID}x`, null, 1]) assert.equal(isUuid(v), false, String(v));
  assert.equal(isLiveSide("us"), true);
  assert.equal(isLiveSide("them"), true);
  for (const v of ["home", "US", "", null]) assert.equal(isLiveSide(v), false);
  assert.equal(isScoreDelta(1), true);
  assert.equal(isScoreDelta(-1), true);
  for (const v of [0, 2, -2, "1", 1.5, null]) assert.equal(isScoreDelta(v), false, String(v));
  for (const p of LIVE_INPUT_PERIODS) assert.equal(isLiveInputPeriod(p), true);
  for (const v of ["FT", "1h", "", null]) assert.equal(isLiveInputPeriod(v), false, String(v));
  for (const v of [0, 7, 99]) assert.equal(isScore(v), true);
  for (const v of [-1, 100, 1.5, "3", null, Number.NaN]) assert.equal(isScore(v), false, String(v));
});

test("점수: 0 아래로, 99 위로 가지 않는다", () => {
  assert.equal(clampScore(-1), 0);
  assert.equal(clampScore(0), 0);
  assert.equal(clampScore(5), 5);
  assert.equal(clampScore(100), 99);
  assert.equal(applyLiveChange(live(), { kind: "score", side: "us", delta: -1 }).scoreUs, 0);
  assert.equal(applyLiveChange(live({ scoreThem: 0 }), { kind: "score", side: "them", delta: -1 }).scoreThem, 0);
  assert.equal(applyLiveChange(live({ scoreUs: 99 }), { kind: "score", side: "us", delta: 1 }).scoreUs, 99);
});

test("누른 즉시 보일 값: 한쪽만 바뀌고, 출처는 관리자 입력", () => {
  const a = applyLiveChange(live({ scoreUs: 1, scoreThem: 2, source: "kfl" }), { kind: "score", side: "us", delta: 1 });
  assert.deepEqual([a.scoreUs, a.scoreThem, a.source], [2, 2, "admin"]);
  const b = applyLiveChange(a, { kind: "score", side: "them", delta: -1 });
  assert.deepEqual([b.scoreUs, b.scoreThem], [2, 1]);
  assert.equal(applyLiveChange(b, { kind: "period", period: "HT" }).period, "HT");
});

test("경기 종료 뒤에는 점수/구간이 바뀌지 않고, 되돌리기는 후반으로", () => {
  const ended = applyLiveChange(live({ scoreUs: 3, scoreThem: 1, period: "2H" }), { kind: "finish" });
  assert.equal(ended.period, "FT");
  assert.equal(applyLiveChange(ended, { kind: "score", side: "us", delta: 1 }), ended);
  assert.equal(applyLiveChange(ended, { kind: "period", period: "ET" }), ended);
  assert.deepEqual(applyLiveChange(ended, { kind: "undo" }), { ...ended, period: "2H" });
  // 종료가 아니면 되돌리기는 아무것도 안 함
  const running = live({ period: "ET" });
  assert.equal(applyLiveChange(running, { kind: "undo" }), running);
});

test("홈팀 왼쪽 (BR-002): 원정 경기는 상대 점수가 먼저", () => {
  assert.deepEqual(homeAwayScore({ us: 3, them: 1 }, true), [3, 1]);
  assert.deepEqual(homeAwayScore({ us: 3, them: 1 }, false), [1, 3]);
});

test("toAdminLive: 줄이 없으면 0:0 전반, 있으면 DB 값", () => {
  assert.deepEqual(toAdminLive(undefined), { scoreUs: 0, scoreThem: 0, period: "1H", source: "admin", updatedAt: null });
  assert.deepEqual(toAdminLive({ score_us: 2, score_them: 1, period: "HT", source: "kfl", updated_at: "2026-12-05T05:40:00.123456+00:00" }), {
    scoreUs: 2,
    scoreThem: 1,
    period: "HT",
    source: "kfl",
    updatedAt: "2026-12-05T05:40:00.123456+00:00",
  });
});

test("seoulDate: 한국 시간 날짜 (자정 경계)", () => {
  assert.equal(seoulDate(Date.parse("2026-12-05T14:59:59Z")), "2026-12-05");
  assert.equal(seoulDate(Date.parse("2026-12-05T15:00:00Z")), "2026-12-06");
});

test("보일 경기: 결과가 안 온 오늘 14:00 경기는 19:00 에도 보인다 (소유자 2026-12-05)", () => {
  const list = [match("today", "2026-12-05T05:00:00Z"), match("next", "2026-12-12T05:00:00Z")];
  assert.deepEqual(ids(liveTargets(list, K + 5 * H)), ["today"]);
  // 같은 날 아침에도 (킥오프 1시간 전 창 밖이어도 오늘이면)
  assert.deepEqual(ids(liveTargets(list, K - 5 * H)), ["today"]);
});

test("보일 경기: 밤 경기는 자정이 지나도 킥오프 4시간 뒤까지, 1시간 전부터는 전날에도", () => {
  // 12/5 22:00 서울 킥오프
  const night = match("night", "2026-12-05T13:00:00Z");
  const k = Date.parse(night.kickoff);
  assert.deepEqual(ids(liveTargets([night, match("next", "2026-12-12T05:00:00Z")], k + 3 * H)), ["night"]);
  assert.deepEqual(ids(liveTargets([night, match("next", "2026-12-12T05:00:00Z")], k + 4 * H)), ["next"]);
  // 12/6 00:30 서울 킥오프 — 12/5 23:30 부터 (같은 12/5 20:00 경기와 함께)
  const late = match("late", "2026-12-05T15:30:00Z");
  const evening = match("evening", "2026-12-05T11:00:00Z");
  const l = Date.parse(late.kickoff);
  assert.deepEqual(ids(liveTargets([late, evening], l - H)), ["evening", "late"]);
  assert.deepEqual(ids(liveTargets([late, evening], l - H - 1)), ["evening"]);
});

test("보일 경기: 끝난 경기는 점수판 줄이 있을 때만 (결과 저장 뒤 되돌리기), 킥오프 순", () => {
  const list = [
    match("b", "2026-12-05T08:00:00Z"),
    match("a", "2026-12-05T05:00:00Z", { status: "finished", hasLive: true }),
    match("c", "2026-12-05T02:00:00Z", { status: "finished" }),
  ];
  assert.deepEqual(ids(liveTargets(list, K + H)), ["a", "b"]);
});

test("보일 경기: 오늘 경기가 없으면 가장 가까운 예정 경기 하나 — 다가오는 경기 먼저", () => {
  const list = [match("old", "2026-11-28T05:00:00Z"), match("far", "2026-12-19T05:00:00Z"), match("soon", "2026-12-12T05:00:00Z")];
  assert.deepEqual(ids(liveTargets(list, K + 6 * 24 * H)), ["soon"]);
  // 다가오는 경기가 없으면 가장 최근에 지난 예정 경기 (결과가 아직 없음)
  const past = [match("older", "2026-11-21T05:00:00Z"), match("old", "2026-11-28T05:00:00Z"), match("done", "2026-11-30T05:00:00Z", { status: "finished", hasLive: true })];
  assert.deepEqual(ids(liveTargets(past, K)), ["old"]);
  assert.deepEqual(liveTargets([], K), []);
  assert.deepEqual(liveTargets([match("bad", "nope")], K), []);
});

test("결과 저장 판단: 아직 예정 + 점수 없음일 때만 저장 (instagram-sync 와 같은 조건)", () => {
  const scheduled = { status: "scheduled" as const, scoreUs: null, scoreThem: null };
  const board = { scoreUs: 3, scoreThem: 2 };
  assert.equal(finishDecision(scheduled, board, { us: 3, them: 2 }), "saved");
  assert.equal(finishDecision({ status: "finished", scoreUs: 3, scoreThem: 2 }, board, { us: 3, them: 2 }), "same");
  assert.equal(finishDecision({ status: "finished", scoreUs: 4, scoreThem: 2 }, board, { us: 3, them: 2 }), "conflict");
  assert.equal(finishDecision({ status: "finished", scoreUs: 3, scoreThem: 3 }, board, { us: 3, them: 2 }), "conflict");
  // 확인 단계에서 본 점수와 지금 점수판이 다르면 아무것도 하지 않는다
  assert.equal(finishDecision(scheduled, board, { us: 2, them: 2 }), "changed");
  assert.equal(finishDecision({ status: "finished", scoreUs: 4, scoreThem: 2 }, board, { us: 3, them: 1 }), "changed");
  // 0:0 무승부도 저장
  assert.equal(finishDecision(scheduled, { scoreUs: 0, scoreThem: 0 }, { us: 0, them: 0 }), "saved");
});

test("되돌리기: 이 화면이 저장했고 그 뒤 경기 행이 그대로이고 연맹 기록이 없을 때만", () => {
  const at = "2026-12-05T07:01:02.123456+00:00";
  const ended = live({ scoreUs: 3, scoreThem: 2, period: "FT", updatedAt: at });
  const row = { status: "finished" as const, scoreUs: 3, scoreThem: 2, updatedAt: at };
  assert.equal(canUndoFinish(row, ended, false), true);
  assert.equal(canUndoFinish(row, ended, true), false, "연맹 결과기록지 반영");
  assert.equal(canUndoFinish({ ...row, updatedAt: "2026-12-05T07:05:00.5+00:00" }, ended, false), false, "그 뒤 경기 행이 바뀜");
  // 밀리초까지 같아도 마이크로초가 다르면 다른 시각
  assert.equal(canUndoFinish({ ...row, updatedAt: "2026-12-05T07:01:02.123999+00:00" }, ended, false), false);
  assert.equal(canUndoFinish({ ...row, scoreUs: 4 }, ended, false), false, "다른 결과");
  assert.equal(canUndoFinish(row, { ...ended, period: "2H" }, false), false);
  assert.equal(canUndoFinish(row, { ...ended, updatedAt: null }, false), false);
});

test("되돌리기: 저장 뒤 경기 폼에서 '예정'으로 돌린 경기는 점수판만 다시 연다", () => {
  const ended = live({ scoreUs: 1, scoreThem: 1, period: "FT", updatedAt: "2026-12-05T07:01:02.1+00:00" });
  const reverted = { status: "scheduled" as const, scoreUs: null, scoreThem: null, updatedAt: "2026-12-05T07:09:00+00:00" };
  assert.equal(canUndoFinish(reverted, ended, false), true);
  assert.equal(canUndoFinish(reverted, { ...ended, period: "HT" }, false), false);
  const body = fn("admin_live_undo");
  assert.match(body, /if v_live\.period = 'FT' and v_status = 'scheduled' then/);
  // 그 길은 경기 행을 건드리지 않는다 (점수판만)
  const reopen = body.slice(body.indexOf("if v_live.period = 'FT' and v_status = 'scheduled' then"), body.indexOf("end if;", body.indexOf("if v_live.period = 'FT' and v_status = 'scheduled' then")));
  assert.doesNotMatch(reopen, /public\.matches/);
});

test("결과 문구: 홈:원정 순, 중간점 없음", () => {
  assert.equal(finishMessage("saved", { us: 3, them: 1 }, true), "경기결과로 저장했습니다 (홈 3 : 1 원정). 홈페이지 경기결과에 바로 반영됩니다.");
  assert.match(finishMessage("saved", { us: 3, them: 1 }, false), /홈 1 : 3 원정/);
  assert.match(finishMessage("same", { us: 2, them: 2 }, true), /이미 같은 결과/);
  assert.match(finishMessage("conflict", { us: 4, them: 2 }, true), /덮어쓰지 않았습니다/);
  assert.match(finishMessage("changed", { us: 4, them: 2 }, true), /다시 눌러 주세요/);
  for (const o of ["saved", "same", "conflict", "changed"] as const) assert.ok(!finishMessage(o, { us: 1, them: 0 }, true).includes("·"));
  assert.equal(isFinishOutcome("saved"), true);
  assert.equal(isFinishOutcome("skipped"), false);
});

test("DB 오류 → 한국어 문구 (DB 함수 message 와 같은 값), 내부 정보 없음", () => {
  assert.match(liveErrorMessage({ code: "42501", message: "not_admin" }), /권한이 없습니다/);
  assert.match(liveErrorMessage({ code: "P0001", message: "live_finished" }), /되돌리기/);
  assert.match(liveErrorMessage({ code: "P0001", message: "match_finished" }), /이미 결과가 들어간 경기/);
  assert.match(liveErrorMessage({ code: "P0001", message: "undo_unavailable" }), /되돌릴 수 없습니다/);
  assert.match(liveErrorMessage({ code: "P0001", message: "no_match" }), /경기를 찾지 못했습니다/);
  assert.match(liveErrorMessage({ code: "22023", message: "bad_input" }), /잘못된 요청/);
  assert.match(liveErrorMessage({ code: "PGRST202", message: "Could not find the function" }), /아직 없습니다/);
  const other = liveErrorMessage({ code: "XX000", message: "select * from secret" });
  assert.equal(other, "저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.");
  assert.equal(liveErrorMessage(null), other);
  const all = [...Object.values(LIVE_PERIOD_LABEL), ...["42501", "22023"].map((code) => liveErrorMessage({ code })), ...["live_finished", "match_finished", "undo_unavailable", "no_match"].map((message) => liveErrorMessage({ message }))];
  for (const s of all) assert.ok(!s.includes("·"), s);
});

test("마지막 저장 시각: 한국 시간 HH:MM:SS", () => {
  assert.equal(liveUpdatedText("2026-12-05T05:32:05.123456+00:00"), "14:32:05");
  assert.equal(liveUpdatedText(null), null);
  assert.equal(liveUpdatedText("nope"), null);
});

test("관리자 메뉴: '실시간 점수'는 최고 관리자/관리자만 (미디어 없음)", () => {
  const hrefs = (role: "owner" | "admin" | "media") => navGroupsFor(role).flatMap((g) => g.items.map((i) => i.href));
  assert.ok(hrefs("owner").includes("/admin/live"));
  assert.ok(hrefs("admin").includes("/admin/live"));
  assert.ok(!hrefs("media").includes("/admin/live"));
  const item = navGroupsFor("owner").flatMap((g) => g.items).find((i) => i.href === "/admin/live");
  assert.equal(item?.label, "실시간 점수");
});

// ── 마이그레이션 ──

test("마이그레이션: match_live 표가 공동 약속(D-104)과 같다", () => {
  assert.match(SQL, /create table if not exists public\.match_live \(/);
  assert.match(SQL, /match_id uuid primary key references public\.matches\(id\) on delete cascade/);
  assert.match(SQL, /score_us smallint not null default 0 check \(score_us between 0 and 99\)/);
  assert.match(SQL, /score_them smallint not null default 0 check \(score_them between 0 and 99\)/);
  assert.match(SQL, /period text not null default '1H' check \(period in \('1H', 'HT', '2H', 'ET', 'PK', 'FT'\)\)/);
  assert.match(SQL, /source text not null default 'admin' check \(source in \('admin', 'kfl'\)\)/);
  assert.match(SQL, /updated_at timestamptz not null default now\(\)/);
  assert.match(SQL, /updated_by text\n\);/);
  assert.match(SQL, /create trigger match_live_audit before insert or update on public\.match_live\s+for each row execute function public\.set_audit\(\);/);
});

test("마이그레이션: RLS — 읽기는 공개, 쓰기는 is_admin() (미디어 제외), grant", () => {
  assert.match(SQL, /alter table public\.match_live enable row level security;/);
  assert.match(SQL, /create policy match_live_read on public\.match_live for select to anon, authenticated using \(true\);/);
  for (const op of ["insert", "update", "delete"]) {
    assert.match(SQL, new RegExp(`create policy match_live_admin_${op} on public\\.match_live for ${op} to authenticated `));
  }
  const writes = SQL.split("\n").filter((l) => /create policy match_live_admin_/.test(l));
  assert.equal(writes.length, 3);
  for (const l of writes) assert.ok(l.includes("public.is_admin()") && !l.includes("is_staff") && !l.includes("anon"), l);
  assert.match(SQL, /grant select on public\.match_live to anon, authenticated;/);
  assert.match(SQL, /grant insert, update, delete on public\.match_live to authenticated;/);
  assert.doesNotMatch(SQL, /grant (insert|update|delete|all)[^;]* to anon/);
});

test("마이그레이션: 함수 4개 — invoker, 첫 검사 is_admin(), 실행은 로그인 사용자만", () => {
  const sigs: Record<string, string> = {
    admin_live_score: "uuid, text, integer",
    admin_live_period: "uuid, text",
    admin_live_finish: "uuid, integer, integer",
    admin_live_undo: "uuid",
  };
  for (const [name, sig] of Object.entries(sigs)) {
    const body = fn(name);
    assert.doesNotMatch(body, /security definer/, name);
    assert.match(body, /set search_path = ''/, name);
    assert.match(body, /begin\n  if not public\.is_admin\(\) then\n    raise exception using errcode = '42501'/, name);
    const esc = sig.replace(/[()]/g, "\\$&");
    assert.match(SQL, new RegExp(`revoke execute on function public\\.${name}\\(${esc}\\) from public, anon;`), name);
    assert.match(SQL, new RegExp(`grant execute on function public\\.${name}\\(${esc}\\) to authenticated;`), name);
  }
});

test("마이그레이션: 점수는 한 문장으로 더하고 0~99, 경기 종료 뒤에는 바꾸지 않는다", () => {
  const body = fn("admin_live_score");
  assert.match(body, /score_us = least\(99, greatest\(0, l\.score_us \+ v_us\)\)/);
  assert.match(body, /score_them = least\(99, greatest\(0, l\.score_them \+ v_them\)\)/);
  assert.match(body, /p_delta not in \(1, -1\)/);
  assert.match(body, /where l\.period <> 'FT'/);
  assert.match(body, /message = 'live_finished'/);
  assert.match(body, /message = 'match_finished'/);
  // 구간 버튼으로 경기 종료를 고르지 못한다
  assert.match(fn("admin_live_period"), /p_period not in \('1H', 'HT', '2H', 'ET', 'PK'\)/);
});

test("마이그레이션: 결과 저장은 예정 + 점수 없음일 때만, 확인한 점수가 다르면 저장 안 함, 점수판과 같은 트랜잭션", () => {
  const body = fn("admin_live_finish");
  assert.match(body, /if v_status = 'scheduled' and v_match_us is null then/);
  assert.match(body, /set status = 'finished', score_us = v_live\.score_us, score_them = v_live\.score_them/);
  assert.match(body, /v_live\.score_us <> p_score_us or v_live\.score_them <> p_score_them/);
  assert.match(body, /'changed'/);
  assert.match(body, /v_outcome := 'same'/);
  assert.match(body, /v_outcome := 'conflict'/);
  assert.match(body, /update public\.match_live l set period = 'FT'/);
  // 경기 행 → 점수판 순으로 잠근다 (되돌리기와 같은 순서)
  assert.ok(body.indexOf("from public.matches m where m.id = p_match_id\n  for update") < body.indexOf("from public.match_live l where l.match_id = p_match_id for update"));
});

test("마이그레이션: 되돌리기는 경기 행이 그대로(updated_at 같음)이고 연맹 기록이 없을 때만", () => {
  const body = fn("admin_live_undo");
  assert.match(body, /v_updated <> v_live\.updated_at/);
  assert.match(body, /g\.applied_hash is not null/);
  assert.match(body, /v_live\.period <> 'FT'/);
  assert.match(body, /message = 'undo_unavailable'/);
  assert.match(body, /set status = 'scheduled', score_us = null, score_them = null/);
  assert.match(body, /set period = '2H'/);
});

test("마이그레이션: 중간점 없음, 비밀 값 없음", () => {
  assert.ok(!SQL.includes("·"));
  assert.doesNotMatch(SQL, /service_role|vault|secret/i);
});
