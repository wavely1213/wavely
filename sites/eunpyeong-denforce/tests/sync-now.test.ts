// 관리자 '지금 동기화' (D-103) — 작업 목록, 결과 해석, 문구, DB 함수 마이그레이션 글 검사 — 실행: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TAGS } from "../src/lib/cache-tags.ts";
import {
  bodyOutcome,
  isSyncJob,
  resultOutcome,
  shortReason,
  shouldUpdateTags,
  startOutcome,
  SYNC_JOBS,
  SYNC_POLL_MS,
  SYNC_WAIT_MS,
  syncJobInfo,
  syncOutcomeMessage,
  waitText,
  type SyncResultRow,
} from "../src/lib/admin/sync-now.ts";

const SQL = readFileSync(new URL("../supabase/migrations/20261205110000_admin_sync_now.sql", import.meta.url), "utf8");
const JOBS = ["instagram-sync", "matchday-poster-sync", "kfl-sync", "kfl-video-sync", "club-video-sync"];
const row = (over: Partial<SyncResultRow> = {}): SyncResultRow => ({ done: true, status_code: 200, timed_out: false, error_msg: null, body: null, ...over });

test("작업 목록: 서버 함수 5개, 한국어 이름, 상태 표", () => {
  assert.deepEqual(
    SYNC_JOBS.map((j) => j.job),
    JOBS,
  );
  assert.deepEqual(
    SYNC_JOBS.map((j) => j.label),
    ["인스타그램", "매치데이 포스터", "KFL 경기/순위", "KFL 영상", "구단 유튜브"],
  );
  assert.deepEqual(
    SYNC_JOBS.map((j) => j.stateTable),
    ["instagram_sync_state", "matchday_poster_sync_state", "kfl_sync_state", "kfl_video_sync_state", "club_video_sync_state"],
  );
});

test("isSyncJob: 목록에 있는 이름만 (drive-library, 대소문자 다름, 빈 값 거부)", () => {
  for (const j of JOBS) assert.equal(isSyncJob(j), true);
  for (const v of ["drive-library", "Instagram-Sync", "", null, undefined, 1, "kfl-sync "]) assert.equal(isSyncJob(v), false);
});

test("캐시 태그: 함수가 쓰는 표를 읽는 공개 데이터", () => {
  assert.deepEqual(syncJobInfo("instagram-sync").tags, [TAGS.news, TAGS.postings, TAGS.matches, TAGS.players]);
  assert.deepEqual(syncJobInfo("matchday-poster-sync").tags, [TAGS.matches]);
  assert.deepEqual(syncJobInfo("kfl-sync").tags, [TAGS.matches, TAGS.standings, TAGS.records]);
  assert.deepEqual(syncJobInfo("kfl-video-sync").tags, [TAGS.matches]);
  assert.deepEqual(syncJobInfo("club-video-sync").tags, [TAGS.news]);
});

test("기다리기: 1.5초마다, 25초까지", () => {
  assert.equal(SYNC_POLL_MS, 1500);
  assert.equal(SYNC_WAIT_MS, 25_000);
});

test("startOutcome: 권한 없음 42501 → denied", () => {
  assert.deepEqual(startOutcome({ code: "42501", message: "not_admin" }), { kind: "denied" });
  assert.deepEqual(startOutcome({ code: "42501", message: "permission denied for function admin_sync_now" }), { kind: "denied" });
});

test("startOutcome: cooldown 남은 초 / cooldown_all 은 전체 제한", () => {
  assert.deepEqual(startOutcome({ code: "P0001", message: "cooldown 42" }), { kind: "cooldown", seconds: 42, all: false });
  assert.deepEqual(startOutcome({ code: "P0001", message: "cooldown_all 300" }), { kind: "cooldown", seconds: 300, all: true });
  // 숫자가 없으면 cooldown 으로 보지 않는다
  assert.equal(startOutcome({ code: "P0001", message: "cooldown" }).kind, "error");
});

test("startOutcome: 모르는 작업 22023, 비밀 값 없음, 함수 없음, 그 밖", () => {
  assert.deepEqual(startOutcome({ code: "22023", message: "unknown_job" }), { kind: "error", reason: "알 수 없는 작업입니다." });
  assert.deepEqual(startOutcome({ code: "P0001", message: "no_secret" }), { kind: "error", reason: "호출 확인 값(Vault)이 없습니다." });
  assert.equal(startOutcome({ code: "PGRST202", message: "Could not find the function" }).kind, "error");
  assert.deepEqual(startOutcome(null), { kind: "error", reason: "요청하지 못했습니다. 잠시 뒤 다시 시도해 주세요." });
  assert.deepEqual(startOutcome({ code: "08006", message: "connection failure" }), { kind: "error", reason: "요청하지 못했습니다. 잠시 뒤 다시 시도해 주세요." });
});

test("resultOutcome: 응답 아직 없음/줄 없음 → running", () => {
  assert.deepEqual(resultOutcome("kfl-sync", null), { kind: "running" });
  assert.deepEqual(resultOutcome("kfl-sync", row({ done: false, status_code: null, timed_out: false })), { kind: "running" });
});

test("resultOutcome: 시간 초과, 연결 실패 → error", () => {
  assert.equal(resultOutcome("instagram-sync", row({ status_code: null, timed_out: true, error_msg: "Timeout of 120000 ms reached" })).kind, "error");
  assert.deepEqual(resultOutcome("instagram-sync", row({ status_code: null, error_msg: "Couldn't resolve host name" })), {
    kind: "error",
    reason: "서버 함수에 연결하지 못했습니다.",
  });
});

test("resultOutcome: 401 / 500(본문 error) / 404(본문 없음)", () => {
  assert.deepEqual(resultOutcome("kfl-sync", row({ status_code: 401, body: '{"error":"unauthorized"}' })), { kind: "error", reason: "호출 확인 값이 맞지 않습니다." });
  assert.deepEqual(resultOutcome("kfl-sync", row({ status_code: 500, body: '{"ok":false,"error":"리그 읽기: timeout"}' })), { kind: "error", reason: "리그 읽기: timeout" });
  assert.deepEqual(resultOutcome("kfl-sync", row({ status_code: 404, body: "<html>Not Found</html>" })), { kind: "error", reason: "응답 코드 404" });
});

test("bodyOutcome: 인스타그램 처리 수 요약", () => {
  const ok = (body: string) => bodyOutcome("instagram-sync", body);
  assert.deepEqual(ok('{"ok":true,"checked":12,"processed":2,"review":1,"errors":0,"warning":null}'), { kind: "ok", summary: "새 게시물 2개, 확인 필요 1개" });
  assert.deepEqual(ok('{"ok":true,"checked":12,"processed":0,"warning":null}'), { kind: "ok", summary: "새 게시물 없음" });
  assert.deepEqual(ok('{"skipped":"already running"}'), { kind: "skipped", reason: "이미 다른 실행이 돌고 있습니다." });
});

test("bodyOutcome: 포스터/영상 연결 수, 키/폴더 없음은 200 이어도 실패", () => {
  assert.deepEqual(bodyOutcome("matchday-poster-sync", '{"ok":true,"applied":["a matchday_poster_url x"],"notes":[]}'), { kind: "ok", summary: "포스터 1개 연결" });
  assert.equal(bodyOutcome("matchday-poster-sync", '{"ok":true,"skipped":true}').kind, "skipped");
  assert.deepEqual(bodyOutcome("matchday-poster-sync", '{"ok":false,"status":"no_folder"}'), { kind: "error", reason: "포스터 폴더가 설정되지 않았습니다." });
  assert.deepEqual(bodyOutcome("kfl-video-sync", '{"ok":false,"status":"no_key"}'), { kind: "error", reason: "API 키가 설정되지 않았습니다." });
  assert.deepEqual(bodyOutcome("kfl-video-sync", '{"ok":true,"entries":40,"applied":[],"notes":[]}'), { kind: "ok", summary: "새 영상 없음" });
  assert.deepEqual(bodyOutcome("club-video-sync", '{"ok":true,"source":"longform","videos":20,"applied":["2026-12-05 a","2026-12-05 b"],"notes":[]}'), {
    kind: "ok",
    summary: "구단영상 2개 추가",
  });
});

test("bodyOutcome: 연맹 결과기록지 확인 수, 경고, 한도, 멈춤", () => {
  assert.deepEqual(bodyOutcome("kfl-sync", '{"ok":true,"games":108,"ours":18,"actions":[{},{}],"warnings":["구단 페이지: 403"]}'), {
    kind: "ok",
    summary: "결과기록지 2개 확인, 확인할 것 1개",
  });
  assert.deepEqual(bodyOutcome("kfl-sync", '{"ok":true,"budget":"하루 예산","actions":[],"warnings":[]}'), { kind: "ok", summary: "새 결과기록지 없음, 오늘 연맹 요청 한도에 닿음" });
  assert.equal(bodyOutcome("kfl-sync", '{"ok":true,"skipped":"paused","until":"2026-12-05T06:00:00Z"}').kind, "skipped");
});

test("bodyOutcome: 모르는 모양/JSON 아님/빈 본문 → 요약 없는 완료", () => {
  assert.deepEqual(bodyOutcome("instagram-sync", null), { kind: "ok", summary: "" });
  assert.deepEqual(bodyOutcome("instagram-sync", "<html>ok</html>"), { kind: "ok", summary: "" });
  assert.deepEqual(bodyOutcome("instagram-sync", "[1,2]"), { kind: "ok", summary: "" });
  assert.deepEqual(bodyOutcome("kfl-video-sync", '{"ok":true}'), { kind: "ok", summary: "새 영상 없음" });
});

test("shortReason: 줄바꿈을 한 칸으로, 길면 자른다", () => {
  assert.equal(shortReason(" a\n\n b  c "), "a b c");
  const long = shortReason("가".repeat(300));
  assert.equal(long.length, 120);
  assert.ok(long.endsWith("…"));
});

test("문구: 완료/건너뜀/진행 중/실패/쿨다운/권한", () => {
  assert.equal(syncOutcomeMessage({ kind: "ok", summary: "새 게시물 2개" }), "완료 — 사이트에 바로 반영됩니다 (새 게시물 2개)");
  assert.equal(syncOutcomeMessage({ kind: "ok", summary: "" }), "완료 — 사이트에 바로 반영됩니다");
  assert.equal(syncOutcomeMessage({ kind: "running" }), "아직 진행 중 — 잠시 뒤 새로고침해 주세요");
  assert.equal(syncOutcomeMessage({ kind: "error", reason: "응답 코드 404" }), "실패 — 응답 코드 404");
  assert.equal(syncOutcomeMessage({ kind: "cooldown", seconds: 42, all: false }), "1분 뒤 다시 누를 수 있어요 (42초)");
  assert.equal(syncOutcomeMessage({ kind: "cooldown", seconds: 300, all: true }), "요청이 많아요 — 5분 뒤 다시 눌러 주세요");
  assert.match(syncOutcomeMessage({ kind: "skipped", reason: "x" }), /^건너뜀 — /);
  assert.match(syncOutcomeMessage({ kind: "denied" }), /^권한이 없습니다/);
  assert.equal(waitText(59), "59초");
  assert.equal(waitText(61), "2분");
});

test("화면 글에 가운뎃점(·)이 없다 (BR-024)", () => {
  const src = readFileSync(new URL("../src/lib/admin/sync-now.ts", import.meta.url), "utf8");
  const panel = readFileSync(new URL("../src/components/admin/SyncNowPanel.tsx", import.meta.url), "utf8");
  assert.ok(!src.includes("·") && !panel.includes("·"));
});

test("updateTag: 완료/진행 중만 (실패, 쿨다운, 건너뜀은 바뀐 것이 없다)", () => {
  assert.equal(shouldUpdateTags({ kind: "ok", summary: "" }), true);
  assert.equal(shouldUpdateTags({ kind: "running" }), true);
  for (const o of [{ kind: "error", reason: "x" }, { kind: "cooldown", seconds: 1, all: false }, { kind: "skipped", reason: "x" }, { kind: "denied" }] as const)
    assert.equal(shouldUpdateTags(o), false);
});

// ── 마이그레이션 글 검사 ─────────────────
const fn = (name: string) => {
  const start = SQL.indexOf(`create or replace function public.${name}(`);
  assert.ok(start >= 0, name);
  return SQL.slice(start, SQL.indexOf("$$;", start));
};

test("마이그레이션: 두 함수 모두 security definer + search_path '' + is_admin() 검사(42501)", () => {
  for (const name of ["admin_sync_now", "admin_sync_result"]) {
    const body = fn(name);
    assert.match(body, /security definer/);
    assert.match(body, /set search_path = ''/);
    assert.match(body, /if not public\.is_admin\(\) then\s+raise exception using errcode = '42501'/);
  }
});

test("마이그레이션: anon/public 실행 거둠, authenticated 만", () => {
  assert.match(SQL, /revoke execute on function public\.admin_sync_now\(text\) from public, anon;/);
  assert.match(SQL, /grant execute on function public\.admin_sync_now\(text\) to authenticated;/);
  assert.match(SQL, /revoke execute on function public\.admin_sync_result\(bigint\) from public, anon;/);
  assert.match(SQL, /grant execute on function public\.admin_sync_result\(bigint\) to authenticated;/);
  assert.doesNotMatch(SQL, /grant [^;]* to anon/);
});

test("마이그레이션: 요청 기록 표는 RLS 켜고 anon/authenticated 권한 없음", () => {
  assert.match(SQL, /alter table public\.admin_sync_requests enable row level security;/);
  assert.match(SQL, /revoke all on public\.admin_sync_requests from anon, authenticated;/);
  assert.doesNotMatch(SQL, /create policy/);
  assert.doesNotMatch(SQL, /grant [^;]* on public\.admin_sync_requests/);
});

test("마이그레이션: 작업 5개 = 앱 목록, 고정 주소/비밀 값 이름/시간 제한은 예약 실행과 같다", () => {
  const body = fn("admin_sync_now");
  const timeouts: Record<string, number> = { "instagram-sync": 120000, "matchday-poster-sync": 60000, "kfl-sync": 150000, "kfl-video-sync": 60000, "club-video-sync": 60000 };
  for (const job of JOBS) {
    assert.ok(SQL.includes(`'${job}'`), job);
    const secret = `${job.replace(/-/g, "_")}_secret`;
    const branch = new RegExp(
      `when '${job}' then\\s+v_url := 'https://vunnzagbsrujdernvetl\\.supabase\\.co/functions/v1/${job}';\\s+v_secret_name := '${secret}';\\s+v_timeout := ${timeouts[job]};`,
    );
    assert.match(body, branch, job);
  }
  // 표의 check 도 같은 5개
  assert.match(SQL, new RegExp(`check \\(job in \\(${JOBS.map((j) => `'${j}'`).join(", ")}\\)\\)`));
  assert.match(body, /else\s+raise exception using errcode = '22023', message = 'unknown_job'/);
});

test("마이그레이션: 쿨다운 60초(cooldown N) + 전체 10분 20번(cooldown_all N), 잠금", () => {
  const body = fn("admin_sync_now");
  assert.match(body, /pg_catalog\.pg_advisory_xact_lock/);
  assert.match(body, /interval '60 seconds'/);
  assert.match(body, /errcode = 'P0001',\s+message = format\('cooldown %s'/);
  assert.match(body, /interval '10 minutes'/);
  assert.match(body, /if v_recent >= 20 then/);
  assert.match(body, /message = format\('cooldown_all %s'/);
});

test("마이그레이션: 비밀 값은 함수 안에서 Vault 로만 읽고 돌려주지 않는다", () => {
  const body = fn("admin_sync_now");
  assert.match(body, /from vault\.decrypted_secrets s where s\.name = v_secret_name/);
  assert.match(body, /net\.http_post\(\s+url := v_url,\s+headers := jsonb_build_object\('Content-Type', 'application\/json', 'x-sync-secret', v_secret\),\s+body := '\{\}'::jsonb,\s+timeout_milliseconds := v_timeout\s+\);/);
  assert.match(body, /returns bigint/);
  assert.match(body, /return v_request_id;/);
  // 비밀 값 변수는 헤더 말고는 어디에도 쓰지 않는다 (예외 메시지, 표, 반환값)
  assert.equal(body.match(/v_secret\b/g)?.length, 4);
  assert.doesNotMatch(body, /return v_secret/);
  // 결과 함수는 Vault 를 읽지 않는다
  assert.doesNotMatch(fn("admin_sync_result"), /vault/);
});

test("마이그레이션: 결과는 이 표의 요청 번호만, pg_net 응답, 본문 2000자", () => {
  const body = fn("admin_sync_result");
  assert.match(body, /returns table \(done boolean, status_code integer, timed_out boolean, error_msg text, body text\)/);
  assert.match(body, /from public\.admin_sync_requests r\s+left join net\._http_response h on h\.id = r\.request_id\s+where r\.request_id = p_request_id/);
  assert.match(body, /left\(h\.content, 2000\)/);
});
