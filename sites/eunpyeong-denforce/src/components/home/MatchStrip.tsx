import { PendingSwitch } from "@/components/match/Live";
import { MatchCard } from "@/components/match/MatchCard";
import { SwipeRow } from "@/components/ui/SwipeRow";
import { homeMatchItems, NEXT_CANDIDATES } from "@/lib/match";
import type { Match } from "@/types";
import styles from "./MatchStrip.module.css";

/**
 * 히어로 아래 경기 띠 (리디자인 D-067, D-034 변경): [지난 경기 | 다음 경기 | 그다음 경기], 빈 칸은 숨기고 남은 칸이 폭을 나눈다.
 * 휴식기(예정 없음)는 최근 결과 3칸. 휴대폰은 스와이프 + 점. 칸 고르기는 lib/match.ts homeMatchItems.
 * 결과 없이 킥오프 2시간이 지난 경기는 지난 경기 자리에 '결과 집계 중', 다음 경기는 그 뒤부터 (D-104) —
 * '결과 집계 중' 경기 수(0 ~ NEXT_CANDIDATES)마다 띠를 미리 그려 두고 브라우저가 고른다(PendingSwitch).
 * finished 는 최근 먼저, upcoming 은 가까운 순.
 * 휴대폰/태블릿(넘기는 줄)은 늘 '다음 경기' 칸부터 보인다 — 지난 경기는 왼쪽으로 넘기면 (D-111, 소유자 "항상 다음 경기부터"). PC 3칸 순서는 그대로.
 */
export function MatchStrip({ finished, upcoming, ourName }: { finished: Match[]; upcoming: Match[]; ourName: string }) {
  const candidates = upcoming.slice(0, NEXT_CANDIDATES);
  const rows = Array.from({ length: candidates.length + 1 }, (_, pending) => (
    <Row key={pending} items={homeMatchItems(finished, upcoming, { pending })} ourName={ourName} />
  ));
  if (candidates.length === 0) return rows[0];
  return <PendingSwitch kickoffs={candidates.map((m) => m.kickoff)} variants={rows} />;
}

function Row({ items, ourName }: { items: Array<{ match: Match; label: string }>; ourName: string }) {
  return (
    <SwipeRow label="경기" fixedOnDesktop tone="dark" className={styles.strip} start={Math.max(0, items.findIndex((it) => it.label === "다음 경기"))}>
      {items.map(({ match, label }, i) => (
        <MatchCard key={match.id} match={match} label={label} ourName={ourName} divided={i > 0} />
      ))}
    </SwipeRow>
  );
}
