"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { isLive, msUntilChange, type LiveWindow } from "@/lib/live";
import { msUntilPendingChange, pendingCount, RESULT_PENDING_LABEL } from "@/lib/match";
import styles from "./Live.module.css";

/**
 * 경기 당일 LIVE (D-092) — 화면은 미리 만들어 캐시하므로 '지금'은 브라우저에서 잰다.
 * 처음 그릴 때는 LIVE 가 아닌 모양(서버와 같음)이고, 붙은 뒤 시간을 재서 바꾼다. 창 시작/끝 때 다시 잰다(최대 1분 간격).
 * 결과 입력(종료)은 데이터 캐시(최대 몇 분) 뒤 반영 — 그 사이 LIVE 가 조금 더 보일 수 있다.
 */
export function useLive(w: LiveWindow | null): boolean {
  const [live, setLive] = useState(false);
  const start = w?.start;
  const end = w?.end;
  useEffect(() => {
    if (start === undefined || end === undefined) return;
    const win = { start, end, href: "" };
    let timer: number | undefined;
    const tick = () => {
      const now = Date.now();
      setLive(isLive(win, now));
      const ms = msUntilChange(win, now);
      if (ms !== null) timer = window.setTimeout(tick, Math.min(ms + 500, 60_000));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [start, end]);
  // 창이 없어지면(종료 입력, 주소 지움) 이전 값과 상관없이 LIVE 아님 — 열려 있던 화면에 LIVE 가 남지 않게
  return start !== undefined && end !== undefined ? live : false;
}

/** LIVE 배지 — LIVE 시간에만 */
export function LiveBadge({ window: w }: { window: LiveWindow | null }) {
  const live = useLive(w);
  if (!live) return null;
  return (
    <span className={styles.badge}>
      <span className={styles.dot} aria-hidden="true" />
      LIVE
    </span>
  );
}

/** '생중계 보기 ↗' 버튼 — LIVE 시간에만, 새 창. 모양은 놓인 곳의 영상 버튼(className) */
export function LiveButton({
  window: w,
  className,
  wrapClassName,
  game,
}: {
  window: LiveWindow | null;
  className?: string;
  wrapClassName?: string;
  /** 읽기 프로그램용 경기 이름 — '2026-11-21 (토) 용인지솔FS vs 서울은평 덴포스' */
  game?: string;
}) {
  const live = useLive(w);
  if (!live || !w) return null;
  const a = (
    <a href={w.href} target="_blank" rel="noopener noreferrer" className={className} aria-label={`생중계 보기${game ? ` - ${game}` : ""} (새 창)`}>
      생중계 보기 <span aria-hidden="true">↗</span>
    </a>
  );
  return wrapClassName ? <div className={wrapClassName}>{a}</div> : a;
}

/** LIVE 가 아닐 때의 내용 — LIVE 시간에는 liveClassName 으로 감싸(예: 휴대폰에서만 보이게) 그린다 */
export function NotLive({ window: w, liveClassName, children }: { window: LiveWindow | null; liveClassName: string; children: ReactNode }) {
  const live = useLive(w);
  return live ? <span className={liveClassName}>{children}</span> : <>{children}</>;
}

/**
 * 휴대폰 다음 홈경기 띠의 링크 (D-092 L4 (가)) — 평소 경기일정(/match/schedule), LIVE 시간에는 생중계(새 창).
 * data-live 로 → / ↗, 숨김 글자(', 경기일정 보기' / ', 생중계 보기 (새 창)')를 CSS 가 바꾼다.
 */
export function LiveLink({
  window: w,
  href,
  className,
  style,
  children,
}: {
  window: LiveWindow | null;
  href: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const live = useLive(w);
  if (live && w) {
    return (
      <a href={w.href} target="_blank" rel="noopener noreferrer" className={className} style={style} data-live="">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} style={style}>
      {children}
    </Link>
  );
}

/**
 * 앞에서부터 '결과 집계 중'(킥오프 + 2시간, 결과 입력 전)인 예정 경기 수 (D-104). kickoffs 는 가까운 순.
 * useLive 와 같은 방식 — 처음 그림은 0(서버와 같음), 붙은 뒤 재고, 다음 킥오프 + 2시간 때 다시 잰다(최대 1분 간격).
 * 결과 입력(종료)은 데이터 캐시(최대 몇 분) 뒤 반영 — 그때 서버가 후보를 다시 넘긴다.
 */
export function usePendingCount(kickoffs: string[]): number {
  const [count, setCount] = useState(0);
  // 배열은 그릴 때마다 새로 오므로 글자로 묶어 비교
  const key = kickoffs.join("|");
  useEffect(() => {
    const list = key === "" ? [] : key.split("|");
    let timer: number | undefined;
    const tick = () => {
      const now = Date.now();
      setCount(pendingCount(list, now));
      const ms = msUntilPendingChange(list, now);
      if (ms !== null) timer = window.setTimeout(tick, Math.min(ms + 500, 60_000));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [key]);
  return count;
}

/**
 * 서버가 미리 그린 모양 중 지금 맞는 것 — variants[n], n = '결과 집계 중' 경기 수 (D-104).
 * 히어로 다음 홈경기 카드, 경기 띠가 쓴다. 처음 그림은 variants[0](서버와 같음)이라 킥오프 2시간 뒤에 연 화면은 붙은 뒤 한 번 바뀐다.
 */
export function PendingSwitch({ kickoffs, variants }: { kickoffs: string[]; variants: ReactNode[] }) {
  const n = usePendingCount(kickoffs);
  return <>{variants[Math.min(n, variants.length - 1)]}</>;
}

/** 경기일정 표 결과 칸 — 킥오프 2시간 뒤(결과 입력 전) '결과 집계 중', 그 전에는 children('-') */
export function PendingText({ kickoff, className, children }: { kickoff: string; className?: string; children: ReactNode }) {
  const n = usePendingCount([kickoff]);
  return n > 0 ? <span className={className}>{RESULT_PENDING_LABEL}</span> : <>{children}</>;
}

/**
 * 경기일정 표의 다음 경기 후보 행 (D-104) — 앞 후보가 '결과 집계 중'이 되면 그다음 행이 다음 경기(nextClassName).
 * kickoffs 는 후보 전체(가까운 순), index 는 이 행의 자리. 처음 그림은 첫 후보가 다음 경기(서버와 같음).
 */
export function NextRow({ kickoffs, index, nextClassName, children }: { kickoffs: string[]; index: number; nextClassName: string; children: ReactNode }) {
  const n = usePendingCount(kickoffs);
  return <tr className={n === index ? nextClassName : undefined}>{children}</tr>;
}
