import "server-only";
import { aggregateUrl, errorCodeOf, failureFromResponse, parseAggregate, type InsightsDimension, type InsightsFailure, type InsightsRow, type InsightsWindow } from "@/lib/admin/insights";

// 관리자 › 인사이트 (D-110) — Vercel Web Analytics 조회 API 를 부르는 유일한 곳.
// 토큰은 서버 환경변수 VERCEL_INSIGHTS_TOKEN (소유자가 Vercel 에 직접 넣는다, NEXT_PUBLIC_ 아님).
// 토큰 값은 요청 헤더에만 쓰고, 돌려주는 값·캐시 키·오류 문구·로그 어디에도 넣지 않는다.
// 관리자 페이지 본문에서 requireAdminPage() 다음에만 부른다.
// 'use cache' 는 쓰지 않는다 — 'use cache' 함수는 서버 참조로 등록돼(빌드마다 다른 ID) 직접 POST 로 부를 수 있고,
// 쿠키를 읽지 못해 스스로 권한을 확인할 수 없다. 그래서 캐시는 이 모듈 안 메모리에 둔다(서버 인스턴스마다).

/** 요청 하나 제한 시간 — 넘으면 '잠시 후 다시 열어 주세요' */
const REQUEST_TIMEOUT_MS = 10_000;
/** 성공한 조회를 다시 쓰는 시간 (5분). 실패는 저장하지 않는다(다시 열면 다시 조회) */
const CACHE_TTL_MS = 5 * 60_000;

export type InsightsQueryResult = { ok: true; rows: InsightsRow[]; fetchedAt: string } | { ok: false; reason: InsightsFailure };
type InsightsQuerySuccess = Extract<InsightsQueryResult, { ok: true }>;

/** 캐시 키(차원·기간·개수) → 성공 결과. 토큰은 키·결과에 들어가지 않는다 */
const cache = new Map<string, { expires: number; result: InsightsQuerySuccess }>();

/** 토큰이 들어 있는지만 (값은 꺼내지 않는다) */
export function isInsightsConfigured(): boolean {
  return Boolean(process.env.VERCEL_INSIGHTS_TOKEN);
}

/**
 * 집계 한 번 (GET …/web-analytics/visits/aggregate). 성공은 5분 동안 다시 쓴다.
 * 관리자 화면이라도 캐시를 두는 이유: 사람마다 다른 값이 아니고(쿠키·세션 안 씀), 조회 한도가 공개돼 있지 않다 (D-110).
 */
export async function queryInsights(by: InsightsDimension, window: InsightsWindow, limit?: number): Promise<InsightsQueryResult> {
  const key = `${by}|${window.since}|${window.until}|${limit ?? ""}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.result;
  const result = await requestAggregate(by, window, limit);
  if (result.ok) {
    // 지난 항목은 넣을 때 치운다 — 기간 끝이 시간마다 바뀌어 키가 계속 새로 생긴다
    for (const [k, v] of cache) if (v.expires <= now) cache.delete(k);
    cache.set(key, { expires: now + CACHE_TTL_MS, result });
  }
  return result;
}

async function requestAggregate(by: InsightsDimension, window: InsightsWindow, limit?: number): Promise<InsightsQueryResult> {
  const token = process.env.VERCEL_INSIGHTS_TOKEN;
  if (!token) return { ok: false, reason: "not-configured" };
  const url = aggregateUrl(by, window, limit);
  let res = await send(url, token);
  // Vercel 쪽 일시 오류(5xx)는 한 번만 다시 — 조사 때 Bad Gateway 를 한 번 봤고 다시 부르니 됐다
  if (res && res.status >= 500) res = await send(url, token);
  if (!res) return { ok: false, reason: "unavailable" };
  if (!res.ok) return { ok: false, reason: failureFromResponse(res.status, await errorCode(res)) };

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return { ok: false, reason: "failed" };
  }
  const rows = parseAggregate(body, by);
  if (!rows) return { ok: false, reason: "failed" };
  return { ok: true, rows, fetchedAt: new Date().toISOString() };
}

/** 응답, 또는 시간 초과·연결 실패면 null. 토큰은 이 헤더에만 쓴다 */
async function send(url: string, token: string): Promise<Response | null> {
  try {
    return await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    return null;
  }
}

/** 오류 본문의 error.code 만 — 읽지 못하면 null (상태 코드로 판단) */
async function errorCode(res: Response): Promise<string | null> {
  try {
    return errorCodeOf(await res.json());
  } catch {
    return null;
  }
}
