import { EmblemFallback } from "@/components/ui/EmblemFallback";
import { FitImage } from "@/components/ui/FitImage";
import type { Player } from "@/types";
import { CAPTAIN_LABEL } from "@/lib/captain";
import type { SeasonRecord } from "@/lib/player-season";
import styles from "./PlayerHero.module.css";

/**
 * 선수 상세 머리 (리디자인 2차 시안 PlayerHero 132:816, D-068, BR-031) — 전폭 black-soft 면.
 * 사진(3:4 칸 꽉 채움, 폭 400 — 흐린 여백 없음 D-107) + 포지션 라벨(yellow) + h1 이름 + 기록 '10골'(출처 줄) 또는 '합류 2026-27 시즌'. 출전 수는 보이지 않는다(D-106).
 * 등번호는 확정됐을 때만 이름 앞 'No.' (BR-025).
 * season 이 있으면(연맹 기록 공개 켜짐) 기록 줄 안A (피그마 302:29926 [확정 2026-11-16]): 큰 줄 + 작은 줄 [선발 (득점) 경고 퇴장] + 출처 줄,
 * 기록지 줄이 없으면 안내 줄만.
 */
export function PlayerHero({
  player,
  positionLabel,
  record,
  season = null,
  joinSeason,
  source,
}: {
  player: Player;
  positionLabel: string;
  /** '10골' — 합류 선수면 null */
  record: string | null;
  /** 연맹 기록 시즌 기록 줄 (안A) — 있으면 record 대신 */
  season?: SeasonRecord | null;
  /** 합류 시즌 '2026-27' — record 가 없을 때 */
  joinSeason: string | null;
  /** 기록 출처 줄 — 실데이터일 때만 */
  source: string | null;
}) {
  return (
    <section className={styles.hero} data-surface="dark" aria-labelledby="player-name">
      <div className={`container ${styles.inner}`}>
        <div className={styles.photo}>
          {player.photo ? (
            <FitImage src={player.photo} alt={player.name} sizes="(max-width: 720px) 100vw, 400px" priority fit="cover" />
          ) : (
            <EmblemFallback label={player.number ?? undefined} />
          )}
        </div>
        <div className={styles.info}>
          <p className={styles.position}>
            {positionLabel} ({player.position})
            {/* 주장단 — 포지션 옆 12, 같은 글자 (D-093, 피그마 252:26616 / 252:26638 / 252:26660) */}
            {player.captain && <span className={styles.captain}>{CAPTAIN_LABEL[player.captain]}</span>}
          </p>
          <h1 id="player-name" className={styles.name}>
            {player.number != null && <span className={styles.number}>No.{player.number} </span>}
            {player.name}
          </h1>
          {season ? (
            <>
              {season.kind === "played" ? (
                <>
                  <p className={styles.record}>{season.big}</p>
                  <ul className={styles.small}>
                    {season.small.map((item) => (
                      <li key={item.label} className={styles.item}>
                        {item.card && <span className={item.card === "yellow" ? styles.cardYellow : styles.cardRed} aria-hidden />}
                        <span className={styles.itemLabel}>{item.label}</span>
                        <span className={styles.itemValue}>{item.value}</span>
                      </li>
                    ))}
                  </ul>
                  <p className={styles.source}>{season.source}</p>
                </>
              ) : (
                <p className={styles.source}>{season.guide}</p>
              )}
            </>
          ) : record ? (
            <>
              <p className={styles.record}>{record}</p>
              {source && <p className={styles.source}>{source}</p>}
            </>
          ) : (
            joinSeason && <p className={styles.join}>합류 {joinSeason} 시즌</p>
          )}
        </div>
      </div>
    </section>
  );
}
