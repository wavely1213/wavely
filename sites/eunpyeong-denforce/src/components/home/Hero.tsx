import Image from "next/image";
import { PendingSwitch } from "@/components/match/Live";
import type { HeroContent } from "@/lib/content/views";
import type { Match } from "@/types";
import styles from "./Hero.module.css";
import { HeroTitle } from "./HeroTitle";
import { NextMatchHero } from "./NextMatchHero";

/**
 * 메인 최상단 (리디자인 D-067): 대표 사진 + 그라데이션(왼쪽 아래 진하게 → 오른쪽 위 옅게), 왼쪽 아래 문구, 오른쪽 아래 다음 홈경기 카드.
 * 사진/문구는 관리자 › 홈페이지 내용 › 메인 (D-046). 두 줄 제목 폭 맞춤은 HeroTitle (D-036).
 * nextHome: 다음 홈경기 후보(가까운 순, 최대 NEXT_CANDIDATES). 결과 없이 킥오프 2시간이 지난 경기는 건너뛴다 — 브라우저가 고른다 (D-104, PendingSwitch).
 */
export function Hero({ nextHome, content, ourName }: { nextHome: Match[]; content: HeroContent; ourName: string }) {
  return (
    <section className={styles.hero} data-surface="dark">
      <Image src={content.image} alt={content.imageAlt} fill preload sizes="100vw" className={styles.bg} />
      <div className={styles.overlay} />
      <div className={`container ${styles.inner}`}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>{content.eyebrow}</p>
          <HeroTitle slogan={content.slogan} name={content.name} className={styles.title} leadClassName={styles.lead} />
        </div>
        {/* 카드 파란 반쪽 질감은 히어로와 같은 사진(같은 주소라 요청이 늘지 않음, D-073 원본 그대로).
            후보마다 카드를 미리 그려 두고, 모두 '결과 집계 중'이면 카드 없음 */}
        {nextHome.length > 0 && (
          <PendingSwitch
            kickoffs={nextHome.map((m) => m.kickoff)}
            variants={[...nextHome.map((m) => <NextMatchHero key={m.id} match={m} ourName={ourName} texture={content.image} />), null]}
          />
        )}
      </div>
    </section>
  );
}
