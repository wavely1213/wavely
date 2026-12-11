"use server";

import { refresh, updateTag } from "next/cache";
import { TAGS } from "@/lib/cache-tags";
import { NOT_ADMIN_MESSAGE, requireAdminAction } from "@/lib/admin/auth";
import {
  finishMessage,
  isFinishOutcome,
  isLiveInputPeriod,
  isLiveSide,
  isScore,
  isScoreDelta,
  isUuid,
  liveErrorMessage,
  type LiveActionResult,
  type LiveInputPeriod,
  type LiveSide,
  type ScoreDelta,
} from "@/lib/admin/live";

// 관리자 › 실시간 점수 (D-104) — 순서: 권한 → 인자 검사 → DB 함수(한 문장으로 더하기 / 잠근 뒤 결과 저장) → updateTag → 화면 다시 그리기.
// 미디어 계정은 들어오지 못한다 (기본 등급 = 최고 관리자/관리자, DB 함수와 RLS 도 is_admin() 으로 막는다).
// 공개 점수판/경기 띠는 경기 데이터 태그(TAGS.matches)로 새로 읽게 한다. 실패해도 화면은 다시 그려 서버 값을 보인다.

const BAD_REQUEST: LiveActionResult = { message: "잘못된 요청입니다. 새로고침해 주세요." };

type FinishRow = { outcome: string; us: number; them: number; home: boolean };

/** 점수판만 바뀐 뒤 — 공개 경기 캐시와 이 화면 */
function afterLive(error: { code?: string; message?: string } | null): LiveActionResult {
  if (!error) updateTag(TAGS.matches);
  refresh();
  return error ? { message: liveErrorMessage(error) } : {};
}

export async function changeLiveScore(matchId: string, side: LiveSide, delta: ScoreDelta): Promise<LiveActionResult> {
  const ctx = await requireAdminAction();
  if (!ctx) return { message: NOT_ADMIN_MESSAGE };
  if (!isUuid(matchId) || !isLiveSide(side) || !isScoreDelta(delta)) return BAD_REQUEST;
  const { error } = await ctx.supabase.rpc("admin_live_score", { p_match_id: matchId, p_side: side, p_delta: delta });
  return afterLive(error);
}

export async function changeLivePeriod(matchId: string, period: LiveInputPeriod): Promise<LiveActionResult> {
  const ctx = await requireAdminAction();
  if (!ctx) return { message: NOT_ADMIN_MESSAGE };
  if (!isUuid(matchId) || !isLiveInputPeriod(period)) return BAD_REQUEST;
  const { error } = await ctx.supabase.rpc("admin_live_period", { p_match_id: matchId, p_period: period });
  return afterLive(error);
}

/** 경기 종료 — 결과로 저장. scoreUs/scoreThem: 확인 단계에서 관리자가 본 점수 (그 사이 바뀌었으면 DB 가 저장하지 않는다) */
export async function finishLiveMatch(matchId: string, scoreUs: number, scoreThem: number): Promise<LiveActionResult> {
  const ctx = await requireAdminAction();
  if (!ctx) return { message: NOT_ADMIN_MESSAGE };
  if (!isUuid(matchId) || !isScore(scoreUs) || !isScore(scoreThem)) return BAD_REQUEST;
  const { data, error } = await ctx.supabase
    .rpc("admin_live_finish", { p_match_id: matchId, p_score_us: scoreUs, p_score_them: scoreThem })
    .maybeSingle<FinishRow>();
  if (error || !data || !isFinishOutcome(data.outcome)) {
    refresh();
    return { message: liveErrorMessage(error) };
  }
  if (data.outcome !== "changed") updateTag(TAGS.matches);
  // 경기가 종료가 되면 선수 시즌 기록(골키퍼 실점 합계 등)도 달라진다 — 경기 폼 저장과 같게
  if (data.outcome === "saved") updateTag(TAGS.records);
  refresh();
  const text = finishMessage(data.outcome, { us: data.us, them: data.them }, data.home);
  return data.outcome === "saved" || data.outcome === "same" ? { notice: text } : { message: text };
}

/** 되돌리기 — 이 화면이 저장한 결과만, 그 뒤 경기 행이 바뀌지 않았고 연맹 기록이 없을 때 (DB 함수가 다시 확인) */
export async function undoLiveFinish(matchId: string): Promise<LiveActionResult> {
  const ctx = await requireAdminAction();
  if (!ctx) return { message: NOT_ADMIN_MESSAGE };
  if (!isUuid(matchId)) return BAD_REQUEST;
  const { error } = await ctx.supabase.rpc("admin_live_undo", { p_match_id: matchId });
  if (!error) {
    updateTag(TAGS.matches);
    updateTag(TAGS.records);
  }
  refresh();
  return error ? { message: liveErrorMessage(error) } : { notice: "되돌렸습니다. 경기결과에서 빠지고 다시 후반입니다." };
}
