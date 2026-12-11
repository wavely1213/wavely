import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { PlayerFilter } from "@/components/player/PlayerFilter";
import { Placeholder } from "@/components/ui/Placeholder";
import { POSITION_LABEL } from "@/data/people";
import { pageMetadata } from "@/lib/page-meta";
import { getPlayersByPosition } from "@/lib/repo";
import styles from "./players.module.css";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("선수", "/team/players");
}

/** 선수 목록 (리디자인 2차 시안) — 카드 아래 출전 줄과 목록 아래 출처 줄은 없앴다: 출전 수를 보이지 않는다 (D-106) */
export default async function PlayersPage() {
  const groups = (await getPlayersByPosition()).map(([position, players]) => ({ position, label: POSITION_LABEL[position], players }));
  return (
    <>
      <PageHeader title="선수" current="/team/players" />
      <div className={`container ${styles.body}`}>
        {/* 선수가 없으면 안내 (디자인 UX 상태 표 208:21545) */}
        {groups.every((g) => g.players.length === 0) ? <Placeholder label="등록된 선수가 없습니다." /> : <PlayerFilter groups={groups} />}
      </div>
    </>
  );
}
