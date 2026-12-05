"use server";

import { refresh, updateTag } from "next/cache";
import { requireAdminAction, type AdminContext } from "@/lib/admin/auth";
import {
  isSyncJob,
  resultOutcome,
  RUNNING,
  shouldUpdateTags,
  startOutcome,
  SYNC_POLL_MS,
  SYNC_WAIT_MS,
  syncJobInfo,
  type SyncJob,
  type SyncNowState,
  type SyncOutcome,
  type SyncResultRow,
} from "@/lib/admin/sync-now";

// 대시보드 › 자동 동기화 '지금 동기화' (D-103) — 순서: 권한 → 작업 이름 검사 → DB 함수 admin_sync_now(요청) → 결과 기다리기 → updateTag → 화면 다시 그리기.
// 서버 함수 주소와 호출 확인 값은 DB 함수 안에만 있다 (앱에 비밀 값 없음). 같은 작업 1분, 전체 10분 20번 제한도 DB 가 막는다.

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 응답이 올 때까지 결과를 다시 읽는다 — SYNC_WAIT_MS 가 지나면 '아직 진행 중' (서버 함수는 계속 돈다) */
async function waitResult(ctx: AdminContext, job: SyncJob, requestId: number): Promise<SyncOutcome> {
  const until = Date.now() + SYNC_WAIT_MS;
  while (Date.now() < until) {
    await sleep(SYNC_POLL_MS);
    const { data, error } = await ctx.supabase.rpc("admin_sync_result", { p_request_id: requestId }).maybeSingle<SyncResultRow>();
    // 요청은 이미 보냈다 — 결과만 못 읽었으면 진행 중으로 안내한다
    if (error) return RUNNING;
    const outcome = resultOutcome(job, data);
    if (outcome.kind !== "running") return outcome;
  }
  return RUNNING;
}

export async function runSyncNow(_prev: SyncNowState, fd: FormData): Promise<SyncNowState> {
  // 미디어 계정은 들어오지 못한다 (기본 등급 = 최고 관리자/관리자, DB 도 is_admin() 으로 막는다)
  const ctx = await requireAdminAction();
  if (!ctx) return { outcome: { kind: "denied" } };
  const job = fd.get("job");
  if (!isSyncJob(job)) return { outcome: { kind: "error", reason: "알 수 없는 작업입니다." } };

  const { data: requestId, error } = await ctx.supabase.rpc("admin_sync_now", { p_job: job });
  if (error || !Number.isSafeInteger(requestId)) return { outcome: startOutcome(error) };

  const outcome = await waitResult(ctx, job, requestId as number);
  if (shouldUpdateTags(outcome)) for (const tag of syncJobInfo(job).tags) updateTag(tag);
  // 대시보드의 마지막 확인/성공 시각을 새로 읽는다
  refresh();
  return { outcome };
}
