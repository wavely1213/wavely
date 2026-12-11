// 경기 중 실시간 스코어 (D-104) — 줄 읽기, 홈/원정 순서, 진행 이름, 읽기 창과 간격 — 실행: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { LIVE_AFTER_MS } from "../src/lib/live.ts";
import { LIVE_PERIODS, LIVE_SCORE_FT_POLL_MS, LIVE_SCORE_POLL_MS, liveScoreSides, liveScoreUrl, PERIOD_LABEL, pollStep, scoreWindow, toLiveScore, type LiveScore } from "../src/lib/live-score.ts";

const K = Date.parse("2026-12-05T05:00:00Z"); // 14:00 서울 (4R 화성FS)
const H = 3600_000;
const row = { match_id: "m4", score_us: 3, score_them: 1, period: "2H", updated_at: "2026-12-05T06:10:00+00:00" };
/** 4R 경기의 읽기 창 (scoreWindow 와 같은 값 — 아래 테스트에서 확인) */
const W = { start: K, end: K + LIVE_AFTER_MS };
const live = (period: LiveScore["period"]): LiveScore => ({ matchId: "m4", scoreUs: 3, scoreThem: 1, period, updatedAt: row.updated_at });

test("진행 이름: 전반 / 하프타임 / 후반 / 연장 / 승부차기 / 경기 종료, 중간점 없음", () => {
  assert.deepEqual(
    LIVE_PERIODS.map((p) => PERIOD_LABEL[p]),
    ["전반", "하프타임", "후반", "연장", "승부차기", "경기 종료"],
  );
  assert.ok(Object.values(PERIOD_LABEL).every((l) => !l.includes("·")));
});

test("toLiveScore: DB 줄을 LiveScore 로, 모양이 다르면 null (DB check 와 같은 범위 0~99)", () => {
  assert.deepEqual(toLiveScore(row), { matchId: "m4", scoreUs: 3, scoreThem: 1, period: "2H", updatedAt: row.updated_at });
  assert.deepEqual(toLiveScore({ ...row, score_us: 0, score_them: 99, period: "FT" })?.period, "FT");
  assert.equal(toLiveScore(undefined), null);
  assert.equal(toLiveScore(null), null);
  assert.equal(toLiveScore("x"), null);
  assert.equal(toLiveScore({ ...row, period: "3H" }), null);
  assert.equal(toLiveScore({ ...row, score_us: -1 }), null);
  assert.equal(toLiveScore({ ...row, score_them: 100 }), null);
  assert.equal(toLiveScore({ ...row, score_us: 1.5 }), null);
  assert.equal(toLiveScore({ ...row, score_us: "3" }), null);
  assert.equal(toLiveScore({ ...row, match_id: 4 }), null);
  assert.equal(toLiveScore({ ...row, updated_at: null }), null);
});

test("liveScoreSides: 홈팀 먼저 (BR-002) — 홈경기 우리:상대, 원정 상대:우리", () => {
  assert.deepEqual(liveScoreSides(live("2H"), true), [3, 1]);
  assert.deepEqual(liveScoreSides(live("2H"), false), [1, 3]);
});

test("liveScoreUrl: 이 경기 한 줄만, 필요한 칸만, 경기 id 는 주소용으로 감싼다", () => {
  assert.equal(
    liveScoreUrl("https://x.supabase.co", "6d7d7de0-0000-4000-8000-000000000000"),
    "https://x.supabase.co/rest/v1/match_live?match_id=eq.6d7d7de0-0000-4000-8000-000000000000&select=match_id,score_us,score_them,period,updated_at",
  );
  assert.ok(liveScoreUrl("https://x.supabase.co", "a&b=c").includes("match_id=eq.a%26b%3Dc&"));
});

test("scoreWindow: 킥오프 ~ 4시간 뒤(D-092 LIVE 끝과 같음), 날짜 오류면 null", () => {
  assert.deepEqual(scoreWindow("2026-12-05T14:00:00+09:00"), W);
  assert.equal(scoreWindow("nope"), null);
});

test("pollStep: 킥오프 전에는 읽지 않고 킥오프에 다시", () => {
  assert.deepEqual(pollStep(W, K - 2 * H, { last: null, fetched: false, visible: true }), { fetch: false, nextMs: 2 * H });
  assert.deepEqual(pollStep(W, K - 1, { last: null, fetched: false, visible: true }), { fetch: false, nextMs: 1 });
});

test("pollStep: 킥오프부터 4시간 동안 20초마다 (줄이 없어도, 결과 집계 중 2시간 뒤에도)", () => {
  const rows: number[] = [K, K + 30 * 60_000, K + 2 * H, K + 4 * H - LIVE_SCORE_POLL_MS];
  for (const now of rows) {
    assert.deepEqual(pollStep(W, now, { last: null, fetched: true, visible: true }), { fetch: true, nextMs: LIVE_SCORE_POLL_MS }, String((now - K) / H));
    assert.deepEqual(pollStep(W, now, { last: live("2H"), fetched: true, visible: true }), { fetch: true, nextMs: LIVE_SCORE_POLL_MS });
  }
  // 창 끝이 20초보다 가까우면 끝에 다시 (그때 그만)
  assert.deepEqual(pollStep(W, K + 4 * H - 5_000, { last: null, fetched: true, visible: true }), { fetch: true, nextMs: 5_000 });
});

test("pollStep: 경기 종료(FT)를 읽은 뒤에도 창 끝까지 1분마다 (되돌리기로 다시 열림)", () => {
  assert.deepEqual(pollStep(W, K + H, { last: live("FT"), fetched: true, visible: true }), { fetch: true, nextMs: LIVE_SCORE_FT_POLL_MS });
  assert.equal(LIVE_SCORE_FT_POLL_MS, 60_000);
  // 창 끝이 1분보다 가까우면 끝에 다시 (그때 그만)
  assert.deepEqual(pollStep(W, K + 4 * H - 10_000, { last: live("FT"), fetched: true, visible: true }), { fetch: true, nextMs: 10_000 });
  // 되돌리기로 2H 가 되면 다시 20초마다
  assert.deepEqual(pollStep(W, K + H + LIVE_SCORE_FT_POLL_MS, { last: live("2H"), fetched: true, visible: true }), { fetch: true, nextMs: LIVE_SCORE_POLL_MS });
  // 하프타임은 계속 읽는다
  assert.deepEqual(pollStep(W, K + H, { last: live("HT"), fetched: true, visible: true }), { fetch: true, nextMs: LIVE_SCORE_POLL_MS });
});

test("pollStep: 탭이 안 보이면 읽지 않고 멈춤 (다시 보이면 처음부터)", () => {
  assert.deepEqual(pollStep(W, K + H, { last: null, fetched: false, visible: false }), { fetch: false, nextMs: null });
  assert.deepEqual(pollStep(W, K - H, { last: null, fetched: false, visible: false }), { fetch: false, nextMs: null });
});

test("pollStep: 4시간 뒤(결과 집계 중)는 이번 열람에서 안 읽었을 때만 한 번", () => {
  assert.deepEqual(pollStep(W, K + 4 * H, { last: null, fetched: false, visible: true }), { fetch: true, nextMs: null });
  assert.deepEqual(pollStep(W, K + 5 * H, { last: null, fetched: true, visible: true }), { fetch: false, nextMs: null });
  assert.deepEqual(pollStep(W, K + 30 * H, { last: live("FT"), fetched: true, visible: true }), { fetch: false, nextMs: null });
});
