"use client";

import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import { liveScoreSides, liveScoreUrl, PERIOD_LABEL, pollStep, scoreWindow, toLiveScore, type LiveScore, type ScoreWindow } from "@/lib/live-score";
import { isSupabaseConfigured, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import styles from "./Live.module.css";

/**
 * 경기 중 실시간 스코어 (D-104) — 화면은 미리 만들어 캐시하므로 브라우저가 match_live 를 공개 키로 직접 읽는다(공개 읽기 RLS).
 * 킥오프 ~ 4시간 뒤, 탭이 보일 때만 20초마다. 경기 종료(FT)를 읽은 뒤에는 1분마다(되돌리기). 그 뒤(결과 집계 중)는 열 때 한 번 (lib/live-score pollStep).
 * 같은 경기를 여러 칸(히어로 PC 카드 / 휴대폰 띠 / 경기 띠 / 경기일정 표)이 보여도 경기마다 한 번만 읽는다.
 * 처음 그림은 스코어 없는 모양(서버와 같음, 킥오프 시각)이고, 줄이 오면 바꾼다. 줄이 없으면 지금 모양 그대로.
 */

/** 바뀌는 때가 멀어도 이만큼마다 다시 잰다 — 잠자기, 시계 바뀜 (Live.tsx 와 같음) */
const MAX_WAIT_MS = 60_000;

type Entry = {
  window: ScoreWindow;
  score: LiveScore | null;
  fetched: boolean;
  /** 표가 없거나(마이그레이션 전) 권한 오류 — 이번 열람에서는 더 읽지 않는다 */
  stopped: boolean;
  loading: boolean;
  timer?: number;
  listeners: Set<() => void>;
};

const entries = new Map<string, Entry>();
let watchingVisibility = false;

function run(matchId: string) {
  const e = entries.get(matchId);
  if (!e) return;
  window.clearTimeout(e.timer);
  e.timer = undefined;
  if (e.listeners.size === 0 || e.stopped) return;
  const now = Date.now();
  const step = pollStep(e.window, now, { last: e.score, fetched: e.fetched, visible: document.visibilityState === "visible" });
  if (step.fetch) void load(matchId, e);
  if (step.nextMs !== null) e.timer = window.setTimeout(() => run(matchId), Math.min(step.nextMs, MAX_WAIT_MS));
}

async function load(matchId: string, e: Entry) {
  if (e.loading) return;
  e.loading = true;
  try {
    const res = await fetch(liveScoreUrl(SUPABASE_URL, matchId), {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` },
      cache: "no-store",
    });
    if (!res.ok) {
      // 4xx(표 없음, 권한)는 다시 읽어도 같다 — 그만. 5xx / 429 는 다음 차례에 다시
      if (res.status >= 400 && res.status < 500 && res.status !== 429) e.stopped = true;
      return;
    }
    const rows: unknown = await res.json();
    e.score = toLiveScore(Array.isArray(rows) ? rows[0] : null);
    e.fetched = true;
    e.listeners.forEach((l) => l());
  } catch {
    // 네트워크 오류 — 지난 값 그대로 두고 다음 차례에 다시 읽는다
  } finally {
    e.loading = false;
  }
}

function subscribe(matchId: string, w: ScoreWindow, listener: () => void): () => void {
  let e = entries.get(matchId);
  if (!e) {
    e = { window: w, score: null, fetched: false, stopped: false, loading: false, listeners: new Set() };
    entries.set(matchId, e);
  }
  const entry = e;
  const moved = entry.window.start !== w.start;
  entry.window = w;
  entry.listeners.add(listener);
  if (!watchingVisibility) {
    watchingVisibility = true;
    // 다시 보이면 바로 잰다(경기 중이면 바로 읽음). 안 보이는 동안은 다음 차례에 읽지 않고 멈춘다
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") entries.forEach((_, id) => run(id));
    });
  }
  if (entry.listeners.size === 1 || moved) run(matchId);
  return () => {
    entry.listeners.delete(listener);
    // 읽은 값은 남겨 둔다 — 칸이 바뀌어(다음 경기 → 결과 집계 중) 다시 붙어도 바로 보이게
    if (entry.listeners.size === 0) {
      window.clearTimeout(entry.timer);
      entry.timer = undefined;
    }
  };
}

const noop = () => {};

/** 이 경기의 실시간 스코어 줄 — 없거나 아직 안 읽었으면 null. 예정 경기에만 쓴다 */
export function useLiveScore(matchId: string, kickoff: string): LiveScore | null {
  const sub = useCallback(
    (listener: () => void) => {
      const w = scoreWindow(kickoff);
      // 고정 데이터 모드(Supabase 설정 없음)는 읽을 곳이 없다
      if (!w || !isSupabaseConfigured()) return noop;
      return subscribe(matchId, w, listener);
    },
    [matchId, kickoff],
  );
  return useSyncExternalStore(
    sub,
    () => entries.get(matchId)?.score ?? null,
    () => null,
  );
}

type Props = { matchId: string; kickoff: string };

/**
 * 킥오프 시각 자리 — 스코어 줄이 있으면 '홈 n : m 원정'(BR-002, isHome 으로 우리/상대를 홈/원정에), 없으면 children(지금 모양).
 * className 이 있으면 스코어를 그 span 으로 감싼다(경기일정 표 결과 상자).
 * 숨김 글자(sr-only)는 붙이지 않는다 — 넘기는 경기 띠 안에서 절대 위치 글자가 화면 밖으로 나가 가로 넘침이 생김(390 확인). 종료 스코어처럼 'n : m' 그대로
 */
export function LiveScoreOr({ matchId, kickoff, isHome, className, children }: Props & { isHome: boolean; className?: string; children: ReactNode }) {
  const s = useLiveScore(matchId, kickoff);
  if (!s) return <>{children}</>;
  const [home, away] = liveScoreSides(s, isHome);
  const text = `${home} : ${away}`;
  return className ? <span className={className}>{text}</span> : <>{text}</>;
}

/** LIVE 배지 옆 경기 진행 ('전반' / '하프타임' / '후반' / '연장' / '승부차기' / '경기 종료') — 스코어 줄이 있을 때만 */
export function LivePeriod({ matchId, kickoff }: Props) {
  const s = useLiveScore(matchId, kickoff);
  if (!s) return null;
  return <span className={styles.period}>{PERIOD_LABEL[s.period]}</span>;
}
