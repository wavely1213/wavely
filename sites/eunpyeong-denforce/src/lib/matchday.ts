// 매치데이 포스터 팝업 (D-096, NEXT MATCH D-102, 선발 라인업 D-103) — 순수 함수 (테스트: matchday.test.ts)
// 판정 (브라우저, 서울 시각, 소유자 2026-11-15 / NEXT 2026-11-22 / 선발 라인업 2026-12-05):
//   0) NEXT MATCH 포스터가 있으면 경기 전날 23:59:59 까지 NEXT (경기 날 창이 열린 경기가 없을 때만, 가장 가까운 앞 경기 하나)
//   1) 경기 날 0:00 전 → MATCH DAY / 선발 라인업 / FULL TIME 없음
//   2) FULL TIME 포스터 있음 → FULL TIME, 그날 23:59:59 까지
//   3) 없고 경기가 안 끝남(종료 입력 전, 그리고 킥오프 + 1시간 전 — D-112, 전에는 4시간) → 선발 라인업(인스타 STARTING V)이 올라왔으면 그것, 아니면 MATCH DAY
//   4) 끝났는데 FULL TIME 아직 없음 → 없음
//   5) 다음 날 0:00 → 없음
// 화면은 미리 만들어 캐시하므로 '지금'은 브라우저에서 잰다(D-092 와 같음) — 서버는 창과 포스터만 넘긴다.
import type { Match } from "@/types";

const KST_MS = 9 * 3600_000;
const DAY_MS = 24 * 3600_000;
/** MATCH DAY / 선발 라인업 팝업은 킥오프 뒤 이만큼 지나면 내려간다 (D-112, 소유자 "경기시간 기준, 1시간 지나면 자동으로 내려가게". 전에는 4시간 = D-092 LIVE 창 끝) */
export const MATCH_END_AFTER_MS = 1 * 3600_000;

export type PosterKind = "next" | "matchday" | "lineup" | "fulltime";

export type PosterWindow = {
  matchId: string;
  /** 경기 날 서울 0시 */
  start: number;
  /** 다음 날 서울 0시 */
  end: number;
  /** 킥오프 + 1시간 (MATCH DAY / 선발 라인업이 내려가는 때, D-112) */
  matchEnd: number;
  finished: boolean;
  matchday: string | null;
  fulltime: string | null;
  /** NEXT MATCH 포스터 — 경기 날 0시 전까지 (D-102) */
  next: string | null;
  /** 선발 라인업 — 경기 날 올라오면 경기 끝까지 MATCH DAY 대신 (D-103) */
  lineup: string | null;
  /** 포스터를 누르면 갈 인스타 게시물 (없으면 그림만) */
  matchdayPost: string | null;
  fulltimePost: string | null;
  nextPost: string | null;
  lineupPost: string | null;
  opponent: string;
  isHome: boolean;
  kickoff: string;
};

export type ActivePoster = { window: PosterWindow; kind: PosterKind; image: string };

/** 'YYYY-MM-DD' (서울) */
export function kstDay(ms: number): string {
  return new Date(ms + KST_MS).toISOString().slice(0, 10);
}

function kstMidnight(ms: number): number {
  return Math.floor((ms + KST_MS) / DAY_MS) * DAY_MS - KST_MS;
}

const https = (u: string | null | undefined) => (u?.startsWith("https://") ? u : null);
const instagram = (u: string | null | undefined) => (u?.startsWith("https://www.instagram.com/") ? u : null);

/**
 * 이 경기의 창. 날짜 오류면 null. 포스터가 하나도 없는 경기도 창을 만든다 —
 * 경기 날 NEXT 막기와 '가장 가까운 앞 경기' 판단에 포스터 없는 경기도 들어가야 하므로 (D-102 총괄 검토)
 */
export function posterWindow(
  m: Pick<Match, "id" | "kickoff" | "status" | "opponent" | "isHome" | "matchdayPoster" | "fulltimePoster" | "matchdayPost" | "fulltimePost" | "nextPoster" | "nextPost" | "lineupPoster" | "lineupPost">,
): PosterWindow | null {
  const matchday = https(m.matchdayPoster);
  const fulltime = https(m.fulltimePoster);
  const next = https(m.nextPoster);
  const lineup = https(m.lineupPoster);
  const k = Date.parse(m.kickoff);
  if (!Number.isFinite(k)) return null;
  const start = kstMidnight(k);
  return {
    matchId: m.id,
    start,
    end: start + DAY_MS,
    matchEnd: k + MATCH_END_AFTER_MS,
    finished: m.status === "finished",
    matchday,
    fulltime,
    next,
    lineup,
    matchdayPost: instagram(m.matchdayPost),
    fulltimePost: instagram(m.fulltimePost),
    nextPost: instagram(m.nextPost),
    lineupPost: instagram(m.lineupPost),
    opponent: m.opponent,
    isHome: m.isHome,
    kickoff: m.kickoff,
  };
}

/** 이 창에 포스터가 하나라도 있는지 — 홈은 하나도 없으면 팝업을 두지 않는다 */
export const hasPoster = (w: PosterWindow) => Boolean(w.matchday || w.fulltime || w.next || w.lineup);

/** 모든 경기의 창, 시작 순 (지난 것도 넘긴다 — 시각은 브라우저가 판단) */
export function posterWindows(matches: readonly Match[]): PosterWindow[] {
  return matches
    .map(posterWindow)
    .filter((w): w is PosterWindow => w !== null)
    .sort((a, b) => a.start - b.start || a.matchEnd - b.matchEnd);
}

/** 한 창의 지금 상태 */
export function posterAt(w: PosterWindow, now: number): ActivePoster | null {
  if (now < w.start || now >= w.end) return null;
  if (w.fulltime) return { window: w, kind: "fulltime", image: w.fulltime };
  // 선발 라인업이 올라오면 경기 끝까지 MATCH DAY 대신 (D-103) — MATCH DAY 포스터가 없어도
  if (w.lineup && !w.finished && now < w.matchEnd) return { window: w, kind: "lineup", image: w.lineup };
  if (w.matchday && !w.finished && now < w.matchEnd) return { window: w, kind: "matchday", image: w.matchday };
  return null;
}

/**
 * 지금 보일 포스터 — 경기 날 창(FULL TIME / 선발 라인업 / MATCH DAY, 같은 날 두 경기면 먼저 시작하는 것부터)이 먼저,
 * 없으면 NEXT MATCH: 경기 날 0시 전인 경기 중 가장 가까운 것 하나(포스터 유무 무관)에 NEXT 포스터가 있을 때만 (D-102).
 * 더 뒤 경기 NEXT 가 앞 경기를 건너뛰어 뜨지 않는다
 */
export function activePoster(windows: readonly PosterWindow[], now: number): ActivePoster | null {
  for (const w of windows) {
    const a = posterAt(w, now);
    if (a) return a;
  }
  // 오늘이 경기 날인 경기가 있으면(포스터가 없거나 끝났어도) 다음 경기 NEXT 는 다음 날부터
  if (windows.some((w) => now >= w.start && now < w.end)) return null;
  const nearest = windows.find((w) => now < w.start);
  return nearest?.next ? { window: nearest, kind: "next", image: nearest.next } : null;
}

/** '오늘 하루 보지 않기' 저장 키 — 포스터 종류별 (MATCH DAY 를 닫아도 선발 라인업, FULL TIME 은 다시 한 번 뜬다) */
export const hideKey = (matchId: string, kind: PosterKind) => `matchday-popup-hide:${matchId}:${kind}`;

/** 저장값(닫은 서울 날짜)이 오늘이 아니면 보인다. 저장값이 없거나 읽을 수 없어도 보인다 */
export function shouldShowPoster(hidden: string | null, now: number): boolean {
  return hidden !== kstDay(now);
}

/** 다음에 상태가 바뀌는 때까지 남은 시간(ms) — 화면이 그때 다시 잰다. 없으면 null */
export function msUntilPosterChange(windows: readonly PosterWindow[], now: number): number | null {
  const edges = windows.flatMap((w) => [w.start, w.matchEnd, w.end]).filter((t) => t > now);
  return edges.length ? Math.min(...edges) - now : null;
}
