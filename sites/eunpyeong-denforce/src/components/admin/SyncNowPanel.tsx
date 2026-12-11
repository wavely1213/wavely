"use client";

import { useActionState } from "react";
import { syncOutcomeMessage, type SyncJob, type SyncNowState, type SyncOutcome } from "@/lib/admin/sync-now";
import styles from "./admin.module.css";
import local from "./SyncNowPanel.module.css";

type Action = (prev: SyncNowState, formData: FormData) => Promise<SyncNowState>;

/** 한 줄 — 시각은 서버에서 한국 시간 글로 바꿔 넘긴다 */
export type SyncRowView = { job: SyncJob; label: string; lastRun: string; lastOk: string; lastError: string | null };

const TONE: Record<SyncOutcome["kind"], string> = {
  ok: local.ok,
  skipped: "",
  running: "",
  error: local.fail,
  cooldown: "",
  denied: local.fail,
};

function SyncRow({ row, action }: { row: SyncRowView; action: Action }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <li className={local.row}>
      <div className={local.info}>
        <strong>{row.label}</strong>
        <span className={local.meta}>
          마지막 확인 {row.lastRun} / 마지막 성공 {row.lastOk}
        </span>
        {row.lastError && (
          <span className={local.meta}>
            <span className={`${styles.badge} ${styles.badgeYellow}`}>오류</span> {row.lastError}
          </span>
        )}
      </div>
      <form action={formAction}>
        <input type="hidden" name="job" value={row.job} />
        <button type="submit" className={`${styles.buttonGhost} ${styles.buttonSmall}`} disabled={pending}>
          {pending ? "동기화 중…" : "지금 동기화"}
        </button>
      </form>
      {state.outcome && !pending && (
        <p className={`${local.result} ${TONE[state.outcome.kind]}`} role="status">
          {syncOutcomeMessage(state.outcome)}
        </p>
      )}
    </li>
  );
}

/**
 * 대시보드 › 자동 동기화 (D-103) — 예약 실행을 기다리지 않고 서버 함수를 바로 부른다.
 * 최고 관리자/관리자만 (대시보드 자체가 미디어 계정에는 열리지 않는다). action 은 runSyncNow.
 */
export function SyncNowPanel({ rows, action }: { rows: SyncRowView[]; action: Action }) {
  return (
    <section className={styles.panel} aria-labelledby="sync-title">
      <h2 className={styles.panelTitle} id="sync-title">
        자동 동기화
      </h2>
      <p className={`${styles.hint} ${local.lead}`}>평소에는 정해진 시간마다 자동으로 확인합니다. 방금 올린 내용을 바로 반영하려면 &apos;지금 동기화&apos;를 누르세요.</p>
      <ul className={local.rows}>
        {rows.map((r) => (
          <SyncRow key={r.job} row={r} action={action} />
        ))}
      </ul>
    </section>
  );
}
