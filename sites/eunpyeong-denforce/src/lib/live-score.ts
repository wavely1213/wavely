// 경기 중 실시간 스코어 (D-104) — 순수 함수 (테스트: live-score.test.ts)
// 자료: public.match_live (경기마다 한 줄, 관리자 입력 + 연맹 자동). 공개 읽기라 브라우저가 공개 키로 직접 읽는다.
// 화면은 미리 만들어 캐시하므로(D-092 와 같음) 읽기와 '지금'은 브라우저(components/match/LiveScore.tsx)가 맡는다 — 여기는 판단만.
import { LIVE_AFTER_MS } from "./live.ts";

export const LIVE_PERIODS = ["1H", "HT", "2H", "ET", "PK", "FT"] as const;
export type LivePeriod = (typeof LIVE_PERIODS)[number];

export type LiveScore = { matchId: string; scoreUs: number; scoreThem: number; period: LivePeriod; updatedAt: string };

/** 경기 진행 이름 — LIVE 배지 옆 글자 */
export const PERIOD_LABEL: Record<LivePeriod, string> = {
  "1H": "전반",
  HT: "하프타임",
  "2H": "후반",
  ET: "연장",
  PK: "승부차기",
  FT: "경기 종료",
};

/** 경기 중 다시 읽는 간격 */
export const LIVE_SCORE_POLL_MS = 20_000;
/** 경기 종료(FT)를 읽은 뒤 다시 읽는 간격 — 관리자가 되돌리기로 점수판을 다시 열 수 있어 창 끝까지 천천히 */
export const LIVE_SCORE_FT_POLL_MS = 60_000;
/** DB check 와 같은 범위 (0~99) */
const MAX_SCORE = 99;

const isScore = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_SCORE;
const isPeriod = (v: unknown): v is LivePeriod => LIVE_PERIODS.includes(v as LivePeriod);

/** PostgREST 한 줄 → LiveScore. 모양이 다르면 null (화면은 킥오프 시각 그대로) */
export function toLiveScore(row: unknown): LiveScore | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  if (typeof r.match_id !== "string" || typeof r.updated_at !== "string") return null;
  if (!isScore(r.score_us) || !isScore(r.score_them) || !isPeriod(r.period)) return null;
  return { matchId: r.match_id, scoreUs: r.score_us, scoreThem: r.score_them, period: r.period, updatedAt: r.updated_at };
}

/** 공개 읽기 주소 — 이 경기 한 줄만 */
export function liveScoreUrl(supabaseUrl: string, matchId: string): string {
  return `${supabaseUrl}/rest/v1/match_live?match_id=eq.${encodeURIComponent(matchId)}&select=match_id,score_us,score_them,period,updated_at`;
}

/** 홈팀 먼저 [홈, 원정] (BR-002) — score_us / score_them 은 우리 / 상대 */
export function liveScoreSides(s: Pick<LiveScore, "scoreUs" | "scoreThem">, isHome: boolean): [number, number] {
  return isHome ? [s.scoreUs, s.scoreThem] : [s.scoreThem, s.scoreUs];
}

export type ScoreWindow = { start: number; end: number };

/**
 * 실시간 스코어를 읽는 창: 킥오프 ~ 킥오프 4시간 뒤(D-092 LIVE 끝과 같음). 생중계 주소와 상관없음. 날짜 오류면 null.
 * 예정 경기에만 쓴다 — 종료 경기는 matches 의 최종 스코어(화면이 예정 경기에만 LiveScore 를 둔다)
 */
export function scoreWindow(kickoff: string): ScoreWindow | null {
  const k = Date.parse(kickoff);
  if (!Number.isFinite(k)) return null;
  return { start: k, end: k + LIVE_AFTER_MS };
}

export type PollState = {
  /** 마지막으로 읽은 줄 (없으면 null) */
  last: LiveScore | null;
  /** 이번 열람에서 한 번이라도 읽었는지 */
  fetched: boolean;
  /** 탭이 보이는지 (document.visibilityState) */
  visible: boolean;
};

/**
 * 지금 읽을지(fetch), 다음에 다시 잴 때까지(nextMs, null = 그만 — 탭이 다시 보이면 처음부터).
 * - 탭이 안 보이면 읽지 않는다
 * - 킥오프 전: 읽지 않고 킥오프에 다시
 * - 킥오프 ~ 4시간 뒤: 20초마다, 경기 종료(FT)를 읽은 뒤에는 1분마다(되돌리기로 다시 열릴 수 있음)
 * - 4시간 뒤(결과 집계 중): 이번 열람에서 안 읽었으면 한 번만 — 마지막 스코어를 보이게
 */
export function pollStep(w: ScoreWindow, now: number, s: PollState): { fetch: boolean; nextMs: number | null } {
  if (!s.visible) return { fetch: false, nextMs: null };
  if (now < w.start) return { fetch: false, nextMs: w.start - now };
  if (now >= w.end) return { fetch: !s.fetched, nextMs: null };
  if (s.last?.period === "FT") return { fetch: true, nextMs: Math.min(LIVE_SCORE_FT_POLL_MS, w.end - now) };
  return { fetch: true, nextMs: Math.min(LIVE_SCORE_POLL_MS, w.end - now) };
}
