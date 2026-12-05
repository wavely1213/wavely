// 관리자 › 실시간 점수 (D-104) — 경기장 휴대폰으로 넣는 지금 점수/구간, '경기 종료 — 결과로 저장'. 순수 (테스트: live-admin.test.ts)
// 쓰기는 DB 함수(20261205120000_match_live.sql)가 한다 — 점수 +1/-1 을 한 문장으로 더해 두 휴대폰이 동시에 눌러도 서로 덮지 않는다.
// 공개 점수판(lib/live-score.ts)과 묶이지 않게 구간 이름을 여기 따로 둔다 (같은 값).
import type { MatchStatus } from "@/types";

export const LIVE_PERIODS = ["1H", "HT", "2H", "ET", "PK", "FT"] as const;
export type LivePeriod = (typeof LIVE_PERIODS)[number];

/** 화면 버튼으로 고르는 구간 — 경기 종료(FT)는 '결과로 저장' 버튼으로만 (DB 함수 admin_live_period 와 같은 값) */
export const LIVE_INPUT_PERIODS = ["1H", "HT", "2H", "ET", "PK"] as const satisfies readonly LivePeriod[];
export type LiveInputPeriod = (typeof LIVE_INPUT_PERIODS)[number];

export const LIVE_PERIOD_LABEL: Record<LivePeriod, string> = {
  "1H": "전반",
  HT: "하프타임",
  "2H": "후반",
  ET: "연장",
  PK: "승부차기",
  FT: "경기 종료",
};

export type LiveSide = "us" | "them";
export type ScoreDelta = 1 | -1;
export type LiveSource = "admin" | "kfl";

/** DB check (score_us/score_them between 0 and 99) */
export const LIVE_SCORE_MAX = 99;

/** 관리자 화면 한 경기의 점수판 (DB match_live 한 줄). 줄이 없으면 EMPTY_LIVE */
export type AdminLive = { scoreUs: number; scoreThem: number; period: LivePeriod; source: LiveSource; updatedAt: string | null };

export const EMPTY_LIVE: AdminLive = { scoreUs: 0, scoreThem: 0, period: "1H", source: "admin", updatedAt: null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 서버 액션 인자 검사 — 서버 액션은 직접 POST 로도 불리므로 모양을 다시 본다 */
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID.test(v);
}

export function isLiveSide(v: unknown): v is LiveSide {
  return v === "us" || v === "them";
}

export function isScoreDelta(v: unknown): v is ScoreDelta {
  return v === 1 || v === -1;
}

export function isLiveInputPeriod(v: unknown): v is LiveInputPeriod {
  return typeof v === "string" && (LIVE_INPUT_PERIODS as readonly string[]).includes(v);
}

/** 확인 단계에서 본 점수 (0~99 정수) */
export function isScore(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= LIVE_SCORE_MAX;
}

export function clampScore(n: number): number {
  return Math.min(LIVE_SCORE_MAX, Math.max(0, n));
}

/** DB 한 줄 → 화면 값 (period/source 는 DB check 가 지키므로 그대로) */
export function toAdminLive(row: { score_us: number; score_them: number; period: string; source: string; updated_at: string } | undefined): AdminLive {
  if (!row) return EMPTY_LIVE;
  return {
    scoreUs: row.score_us,
    scoreThem: row.score_them,
    period: row.period as LivePeriod,
    source: row.source as LiveSource,
    updatedAt: row.updated_at,
  };
}

export type LiveChange =
  | { kind: "score"; side: LiveSide; delta: ScoreDelta }
  | { kind: "period"; period: LiveInputPeriod }
  | { kind: "finish" }
  | { kind: "undo" };

/**
 * 누른 즉시 화면에 보일 값 (useOptimistic) — DB 함수와 같은 규칙. 서버 값이 오면 그 값으로 바뀐다.
 * 경기 종료 뒤에는 점수/구간이 바뀌지 않고, 되돌리기는 후반으로.
 */
export function applyLiveChange(live: AdminLive, change: LiveChange): AdminLive {
  switch (change.kind) {
    case "score":
      if (live.period === "FT") return live;
      return change.side === "us"
        ? { ...live, scoreUs: clampScore(live.scoreUs + change.delta), source: "admin" }
        : { ...live, scoreThem: clampScore(live.scoreThem + change.delta), source: "admin" };
    case "period":
      return live.period === "FT" ? live : { ...live, period: change.period, source: "admin" };
    case "finish":
      return { ...live, period: "FT", source: "admin" };
    case "undo":
      return live.period === "FT" ? { ...live, period: "2H", source: "admin" } : live;
  }
}

/** 홈팀을 왼쪽에 (BR-002) — [홈 점수, 원정 점수] */
export function homeAwayScore(score: { us: number; them: number }, isHome: boolean): [number, number] {
  return isHome ? [score.us, score.them] : [score.them, score.us];
}

// ── 이 화면에 보일 경기 ──

const HOUR = 3600_000;
/** 킥오프 1시간 전부터 4시간 뒤까지는 날짜가 바뀌어도 보인다 (밤 경기) */
export const LIVE_ADMIN_BEFORE_MS = HOUR;
export const LIVE_ADMIN_AFTER_MS = 4 * HOUR;
/** 페이지가 읽는 지난 경기 범위 — 위 창과 '오늘'을 다 덮는다 */
export const LIVE_LOOKBACK_MS = 30 * HOUR;

/** 한국 시간 날짜 YYYY-MM-DD (한국은 일광 절약 시간 없음) */
export function seoulDate(ms: number): string {
  return new Date(ms + 9 * HOUR).toISOString().slice(0, 10);
}

export type LiveCandidate = { kickoff: string; status: MatchStatus; hasLive: boolean };

function isNearNow(m: LiveCandidate, now: number): boolean {
  const k = Date.parse(m.kickoff);
  if (!Number.isFinite(k)) return false;
  return seoulDate(k) === seoulDate(now) || (now >= k - LIVE_ADMIN_BEFORE_MS && now < k + LIVE_ADMIN_AFTER_MS);
}

/**
 * 이 화면에 보일 경기 — 킥오프가 오늘(서울)이거나 킥오프 1시간 전 ~ 4시간 뒤인 경기 가운데
 * 아직 예정인 경기, 그리고 이미 끝났어도 점수판 줄이 있는 경기(결과 저장 뒤 '되돌리기'와 최종 점수를 보이게).
 * 하나도 없으면 가장 가까운 예정 경기 하나 — 다가오는 경기가 먼저, 없으면 가장 최근에 지난 예정 경기(결과가 아직 없음).
 * 킥오프 순.
 */
export function liveTargets<T extends LiveCandidate>(matches: readonly T[], now: number): T[] {
  const byKickoff = (a: T, b: T) => Date.parse(a.kickoff) - Date.parse(b.kickoff);
  const near = matches.filter((m) => isNearNow(m, now) && (m.status === "scheduled" || m.hasLive)).sort(byKickoff);
  if (near.length > 0) return near;
  const scheduled = matches.filter((m) => m.status === "scheduled" && Number.isFinite(Date.parse(m.kickoff))).sort(byKickoff);
  const next = scheduled.find((m) => Date.parse(m.kickoff) >= now) ?? scheduled.at(-1);
  return next ? [next] : [];
}

// ── 경기 종료 — 결과로 저장 ──

/** DB 함수 admin_live_finish 의 결과 (saved 저장 / same 이미 같은 결과 / conflict 이미 다른 결과 / changed 그 사이 점수가 바뀜) */
export type FinishOutcome = "saved" | "same" | "conflict" | "changed";

export type FinishMatch = { status: MatchStatus; scoreUs: number | null; scoreThem: number | null };

/**
 * 결과 저장 판단 — DB 함수와 같은 규칙 (화면 안내와 테스트용, 실제 판단은 DB 가 잠근 뒤 한다).
 * 확인한 점수가 지금 점수판과 다르면 아무것도 하지 않는다. 경기가 아직 예정이고 점수가 없을 때만 저장(instagram-sync planResult 와 같은 조건).
 */
export function finishDecision(match: FinishMatch, live: { scoreUs: number; scoreThem: number }, confirmed: { us: number; them: number }): FinishOutcome {
  if (live.scoreUs !== confirmed.us || live.scoreThem !== confirmed.them) return "changed";
  if (match.status === "scheduled" && match.scoreUs === null) return "saved";
  if (match.scoreUs === live.scoreUs && match.scoreThem === live.scoreThem) return "same";
  return "conflict";
}

/**
 * 되돌리기를 보일지 — DB 함수 admin_live_undo 와 같은 조건.
 * 점수판이 경기 종료 + 경기가 종료이고 점수가 같음 + 그 저장 뒤 경기 행이 바뀌지 않음(두 줄의 updated_at 이 같다) + 연맹 결과기록지 반영 없음.
 * 점수판은 종료인데 경기가 예정(관리자 경기 폼에서 되돌림)이면 결과가 없으니 점수판만 다시 연다.
 * 시각은 DB 가 돌려준 글 그대로 비교한다 (마이크로초까지 — Date 로 바꾸면 밀리초에서 잘린다)
 */
export function canUndoFinish(
  match: FinishMatch & { updatedAt: string },
  live: AdminLive,
  kflApplied: boolean,
): boolean {
  if (live.period !== "FT") return false;
  if (match.status === "scheduled") return true;
  return (
    live.updatedAt !== null &&
    match.status === "finished" &&
    match.scoreUs === live.scoreUs &&
    match.scoreThem === live.scoreThem &&
    match.updatedAt === live.updatedAt &&
    !kflApplied
  );
}

/** 결과 저장 뒤 안내 — 점수는 홈:원정 순 (BR-002) */
export function finishMessage(outcome: FinishOutcome, score: { us: number; them: number }, isHome: boolean): string {
  const [h, a] = homeAwayScore(score, isHome);
  switch (outcome) {
    case "saved":
      return `경기결과로 저장했습니다 (홈 ${h} : ${a} 원정). 홈페이지 경기결과에 바로 반영됩니다.`;
    case "same":
      return `이미 같은 결과(홈 ${h} : ${a} 원정)가 들어가 있습니다. 점수판만 경기 종료로 바꿨습니다.`;
    case "conflict":
      return `이미 다른 결과(홈 ${h} : ${a} 원정)가 들어가 있어 덮어쓰지 않았습니다. 관리자 › 경기에서 확인해 주세요.`;
    case "changed":
      return `그 사이 점수가 홈 ${h} : ${a} 원정으로 바뀌었습니다. 점수를 확인한 뒤 다시 눌러 주세요.`;
  }
}

export function isFinishOutcome(v: unknown): v is FinishOutcome {
  return v === "saved" || v === "same" || v === "conflict" || v === "changed";
}

/** 서버 액션 결과 — message: 실패(빨간 글), notice: 안내 */
export type LiveActionResult = { message?: string; notice?: string };

/** DB 함수 오류 → 화면 문구 (DB 함수의 errcode/message 와 같은 값. 내부 정보는 보이지 않는다) */
export function liveErrorMessage(error: { code?: string; message?: string } | null): string {
  const message = error?.message ?? "";
  if (error?.code === "42501") return "권한이 없습니다. 최고 관리자/관리자 계정으로 다시 로그인해 주세요.";
  if (message === "live_finished") return "경기 종료로 저장한 경기입니다. 점수를 고치려면 먼저 되돌리기를 눌러 주세요.";
  if (message === "match_finished") return "이미 결과가 들어간 경기입니다. 점수를 고치려면 관리자 › 경기에서 고쳐 주세요.";
  if (message === "undo_unavailable") return "되돌릴 수 없습니다. 그 사이 연맹 기록이나 다른 수정이 들어왔습니다. 관리자 › 경기에서 고쳐 주세요.";
  if (message === "no_match") return "경기를 찾지 못했습니다. 새로고침해 주세요.";
  if (error?.code === "22023" || message === "bad_input") return "잘못된 요청입니다. 새로고침해 주세요.";
  // 함수/표가 아직 없음 (마이그레이션 적용 전)
  if (error?.code === "PGRST202" || error?.code === "42P01") return "DB 에 실시간 점수 기능이 아직 없습니다.";
  return "저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.";
}

/** 마지막 저장 시각 '14:32:05' (한국 시간). 없거나 잘못된 값이면 null */
export function liveUpdatedText(iso: string | null): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return new Date(t + 9 * HOUR).toISOString().slice(11, 19);
}

export const LIVE_SOURCE_LABEL: Record<LiveSource, string> = { admin: "관리자 입력", kfl: "연맹 자동" };
