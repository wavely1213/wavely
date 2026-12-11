"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import {
  applyLiveChange,
  homeAwayScore,
  LIVE_INPUT_PERIODS,
  LIVE_PERIOD_LABEL,
  LIVE_SOURCE_LABEL,
  liveUpdatedText,
  type AdminLive,
  type LiveActionResult,
  type LiveChange,
  type LiveInputPeriod,
  type LiveSide,
  type ScoreDelta,
} from "@/lib/admin/live";
import Link from "./AdminLink";
import styles from "./admin.module.css";
import local from "./LiveScorePanel.module.css";

/** 한 경기 — 글은 서버에서 만들어 넘긴다. 팀은 홈이 왼쪽 (BR-002) */
export type LiveMatchView = {
  id: string;
  /** 대회 / 라운드 */
  label: string;
  /** '12월 5일 (토) 14:00 / 은평다목적체육관' */
  when: string;
  home: string;
  away: string;
  /** 우리가 홈 */
  isHome: boolean;
  live: AdminLive;
  /** 경기 행에 이미 들어간 결과 '홈 2 : 1 원정' (예정이면 null) */
  result: string | null;
  canUndo: boolean;
};

type ScoreAction = (matchId: string, side: LiveSide, delta: ScoreDelta) => Promise<LiveActionResult>;
type PeriodAction = (matchId: string, period: LiveInputPeriod) => Promise<LiveActionResult>;
type FinishAction = (matchId: string, scoreUs: number, scoreThem: number) => Promise<LiveActionResult>;
type UndoAction = (matchId: string) => Promise<LiveActionResult>;

type Actions = { scoreAction: ScoreAction; periodAction: PeriodAction; finishAction: FinishAction; undoAction: UndoAction };

const UNDO_CONFIRM = "되돌리면 경기결과에서 빠지고 다시 후반이 됩니다. 되돌릴까요?";

/** 한 팀 칸: 이름, 큰 점수, +1 / -1 */
function SideColumn({
  name,
  score,
  isUs,
  locked,
  onChange,
}: {
  name: string;
  score: number;
  isUs: boolean;
  locked: boolean;
  onChange: (delta: ScoreDelta) => void;
}) {
  return (
    <div className={local.side}>
      <strong className={local.team}>
        {name}
        {isUs && <span className={`${styles.badge} ${styles.badgeBlue} ${local.us}`}>우리</span>}
      </strong>
      <span className={local.score}>{score}</span>
      <button type="button" className={`${styles.button} ${local.plus}`} disabled={locked} onClick={() => onChange(1)} aria-label={`${name} 1점 더하기`}>
        +1
      </button>
      <button
        type="button"
        className={`${styles.buttonGhost} ${local.minus}`}
        disabled={locked || score === 0}
        onClick={() => onChange(-1)}
        aria-label={`${name} 1점 빼기`}
      >
        -1
      </button>
    </div>
  );
}

/**
 * 경기 하나의 점수판 — 누르면 화면에 바로 보이고(useOptimistic), 서버가 DB 값으로 화면을 다시 그리면 그 값이 이긴다.
 * 점수 +1/-1 은 DB 가 한 문장으로 더한다 (두 휴대폰이 동시에 눌러도 서로 덮지 않음).
 */
function LiveCard({ match, scoreAction, periodAction, finishAction, undoAction }: { match: LiveMatchView } & Actions) {
  const [live, setOptimistic] = useOptimistic(match.live, applyLiveChange);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<LiveActionResult>({});
  const [confirming, setConfirming] = useState(false);

  const run = (change: LiveChange, call: () => Promise<LiveActionResult>) => {
    setResult({});
    startTransition(async () => {
      setOptimistic(change);
      setResult(await call());
    });
  };

  const finished = live.period === "FT";
  // 결과가 이미 들어간 경기는 점수판을 끝내는 것(결과로 저장)만 — DB 함수도 점수/구간을 막는다
  const locked = finished || match.result !== null || confirming;
  const homeSide: LiveSide = match.isHome ? "us" : "them";
  const awaySide: LiveSide = match.isHome ? "them" : "us";
  const [homeScore, awayScore] = homeAwayScore({ us: live.scoreUs, them: live.scoreThem }, match.isHome);
  const score = (side: LiveSide) => (delta: ScoreDelta) => run({ kind: "score", side, delta }, () => scoreAction(match.id, side, delta));
  const updated = liveUpdatedText(live.updatedAt);

  return (
    <article className={local.card} aria-labelledby={`live-${match.id}`}>
      <header className={local.head}>
        <h2 className={local.title} id={`live-${match.id}`}>
          {match.home} vs {match.away}
        </h2>
        <span className={local.meta}>{match.label}</span>
        <span className={local.meta}>{match.when}</span>
      </header>

      <p className={`${local.period} ${finished ? local.periodEnd : ""}`} aria-live="polite">
        {LIVE_PERIOD_LABEL[live.period]}
      </p>

      <div className={local.board}>
        <SideColumn name={match.home} score={homeScore} isUs={match.isHome} locked={locked} onChange={score(homeSide)} />
        <span className={local.colon} aria-hidden="true">
          :
        </span>
        <SideColumn name={match.away} score={awayScore} isUs={!match.isHome} locked={locked} onChange={score(awaySide)} />
      </div>

      {match.result !== null && !finished && (
        <p className={local.notice}>
          이미 결과({match.result})가 들어간 경기입니다. 점수판을 끝내려면 &apos;경기 종료 — 결과로 저장&apos;을 누르세요.
        </p>
      )}

      <div className={local.periods} role="group" aria-label="경기 구간">
        {LIVE_INPUT_PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            className={`${styles.buttonGhost} ${local.periodButton} ${live.period === p ? local.periodOn : ""}`}
            aria-pressed={live.period === p}
            disabled={locked}
            onClick={() => run({ kind: "period", period: p }, () => periodAction(match.id, p))}
          >
            {LIVE_PERIOD_LABEL[p]}
          </button>
        ))}
      </div>

      {!finished && !confirming && (
        <button type="button" className={`${styles.button} ${local.finish}`} onClick={() => setConfirming(true)}>
          경기 종료 — 결과로 저장
        </button>
      )}

      {!finished && confirming && (
        <div className={local.confirm} role="group" aria-label="결과 저장 확인">
          <p>
            최종 점수 <strong>홈 {homeScore} : {awayScore} 원정</strong>으로 경기결과에 저장할까요? 홈페이지 경기결과와 다음 경기에 바로 반영됩니다.
          </p>
          <div className={local.confirmActions}>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                setConfirming(false);
                run({ kind: "finish" }, () => finishAction(match.id, live.scoreUs, live.scoreThem));
              }}
            >
              저장
            </button>
            <button type="button" className={styles.buttonGhost} onClick={() => setConfirming(false)}>
              취소
            </button>
          </div>
        </div>
      )}

      {finished && (
        <div className={local.ended}>
          {match.canUndo ? (
            <button
              type="button"
              className={styles.buttonGhost}
              disabled={pending}
              onClick={() => {
                if (window.confirm(UNDO_CONFIRM)) run({ kind: "undo" }, () => undoAction(match.id));
              }}
            >
              되돌리기
            </button>
          ) : (
            <p className={styles.hint}>
              결과를 고치려면 <Link href={`/admin/matches/${match.id}`}>관리자 › 경기</Link>에서 고쳐 주세요.
            </p>
          )}
        </div>
      )}

      {result.message && (
        <p className={`${local.result} ${local.fail}`} role="alert">
          {result.message}
        </p>
      )}
      {result.notice && (
        <p className={`${local.result} ${local.ok}`} role="status">
          {result.notice}
        </p>
      )}

      <p className={local.meta}>
        {pending ? "저장 중…" : updated ? `마지막 저장 ${updated} (${LIVE_SOURCE_LABEL[live.source]})` : "아직 넣은 점수가 없습니다."}
      </p>
    </article>
  );
}

/**
 * 관리자 › 실시간 점수 (D-104) — 경기장에서 휴대폰(390)으로 쓰는 화면. 최고 관리자/관리자만.
 * 다른 휴대폰에서 넣은 점수는 '새로 읽기'나 다음 버튼을 누를 때 보인다.
 */
export function LiveScorePanel({ matches, ...actions }: { matches: LiveMatchView[] } & Actions) {
  const router = useRouter();
  const [reloading, startReload] = useTransition();
  return (
    <>
      <div className={local.toolbar}>
        <p className={styles.hint}>다른 휴대폰에서 넣은 점수는 &apos;새로 읽기&apos;를 누르면 보입니다.</p>
        <button type="button" className={`${styles.buttonGhost} ${styles.buttonSmall}`} disabled={reloading} onClick={() => startReload(() => router.refresh())}>
          {reloading ? "읽는 중…" : "새로 읽기"}
        </button>
      </div>
      <div className={local.cards}>
        {matches.map((m) => (
          <LiveCard key={m.id} match={m} {...actions} />
        ))}
      </div>
    </>
  );
}
