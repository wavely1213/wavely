import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "@/components/admin/AdminLink";
import { LiveScorePanel, type LiveMatchView } from "@/components/admin/LiveScorePanel";
import { AdminLoading, PageTitle } from "@/components/admin/PageTitle";
import styles from "@/components/admin/admin.module.css";
import { requireAdminPage } from "@/lib/admin/auth";
import { canUndoFinish, homeAwayScore, LIVE_LOOKBACK_MS, liveTargets, toAdminLive } from "@/lib/admin/live";
import { formatKickoff } from "@/lib/format";
import { matchLabel } from "@/lib/match";
import { getSiteContent } from "@/lib/repo";
import type { MatchStatus } from "@/types";
import { changeLivePeriod, changeLiveScore, finishLiveMatch, undoLiveFinish } from "./actions";

export const metadata: Metadata = { title: "실시간 점수" };

// 관리자 › 실시간 점수 (D-104) — 경기장에서 휴대폰으로 지금 점수/구간을 넣고, 끝나면 '경기 종료 — 결과로 저장'.
// 최고 관리자/관리자만 (기본 등급 — 미디어는 들어오지 못한다). 쓰기는 actions.ts 의 DB 함수 4개.

type MatchRow = {
  id: string;
  competition: string;
  round: string;
  kickoff: string;
  venue: string;
  is_home: boolean;
  opponent: string;
  status: MatchStatus;
  score_us: number | null;
  score_them: number | null;
  updated_at: string;
};
type LiveRow = { match_id: string; score_us: number; score_them: number; period: string; source: string; updated_at: string };

export default function LiveAdminPage() {
  return (
    <>
      <PageTitle
        title="실시간 점수"
        description="경기 중 점수와 구간을 누르면 홈페이지에 반영됩니다. 경기가 끝나면 '경기 종료 — 결과로 저장'을 누르세요."
      />
      <Suspense fallback={<AdminLoading />}>
        <LiveMatches />
      </Suspense>
    </>
  );
}

async function LiveMatches() {
  const { supabase } = await requireAdminPage();
  // 요청마다 (위 requireAdminPage 가 쿠키를 읽어 미리 렌더하지 않는다 — 대시보드와 같다)
  const now = new Date().getTime();
  const since = new Date(now - LIVE_LOOKBACK_MS).toISOString();
  // 예정 경기 전부(가장 가까운 예정 경기 찾기) + 최근 지난 경기(오늘 끝낸 경기의 되돌리기)
  const [matches, siteContent] = await Promise.all([
    supabase
      .from("matches")
      .select("id, competition, round, kickoff, venue, is_home, opponent, status, score_us, score_them, updated_at")
      .or(`status.eq.scheduled,kickoff.gte.${since}`)
      .order("kickoff")
      .returns<MatchRow[]>(),
    getSiteContent(),
  ]);
  if (matches.error) {
    return (
      <p className={styles.formMessage} role="alert">
        경기를 불러오지 못했습니다. 새로고침해 주세요.
      </p>
    );
  }
  const rows = matches.data ?? [];
  const ids = rows.map((m) => m.id);
  const [live, kfl] = await Promise.all([
    ids.length
      ? supabase.from("match_live").select("match_id, score_us, score_them, period, source, updated_at").in("match_id", ids).returns<LiveRow[]>()
      : { data: [] as LiveRow[], error: null },
    // 연맹 결과기록지가 반영된 경기는 되돌리지 않는다 — 못 읽으면 되돌리기를 보이지 않는다
    ids.length ? supabase.from("kfl_games").select("match_id").in("match_id", ids).not("applied_hash", "is", null) : { data: [], error: null },
  ]);
  if (live.error) {
    return (
      <p className={styles.formMessage} role="alert">
        실시간 점수를 불러오지 못했습니다. DB 에 실시간 점수 표가 아직 없으면 마이그레이션(20261205120000_match_live.sql)을 먼저 적용해 주세요.
      </p>
    );
  }

  const liveById = new Map((live.data ?? []).map((l) => [l.match_id, l]));
  const kflApplied = new Set((kfl.data ?? []).map((g) => g.match_id as string));
  const targets = liveTargets(
    rows.map((m) => ({ ...m, hasLive: liveById.has(m.id) })),
    now,
  );
  if (targets.length === 0) {
    return (
      <p className={`${styles.panel} ${styles.empty}`}>
        예정된 경기가 없습니다. <Link href="/admin/matches/new">경기 추가 →</Link>
      </p>
    );
  }

  const ourName = siteContent["site.name"];
  const views: LiveMatchView[] = targets.map((m) => {
    const state = toAdminLive(liveById.get(m.id));
    const { date, time } = formatKickoff(m.kickoff);
    const result =
      m.status === "finished" && m.score_us !== null && m.score_them !== null ? homeAwayScore({ us: m.score_us, them: m.score_them }, m.is_home) : null;
    return {
      id: m.id,
      label: matchLabel(m),
      when: `${date} ${time}${m.venue ? ` / ${m.venue}` : ""}`,
      home: m.is_home ? ourName : m.opponent,
      away: m.is_home ? m.opponent : ourName,
      isHome: m.is_home,
      live: state,
      result: result ? `홈 ${result[0]} : ${result[1]} 원정` : null,
      canUndo:
        !kfl.error &&
        canUndoFinish({ status: m.status, scoreUs: m.score_us, scoreThem: m.score_them, updatedAt: m.updated_at }, state, kflApplied.has(m.id)),
    };
  });

  return (
    <LiveScorePanel
      matches={views}
      scoreAction={changeLiveScore}
      periodAction={changeLivePeriod}
      finishAction={finishLiveMatch}
      undoAction={undoLiveFinish}
    />
  );
}
