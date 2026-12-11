// DB → 사이트 캐시 갱신 요청 검사 (D-105). POST /api/revalidate 가 쓴다 — 테스트: tests/site-revalidate.test.ts
// 보내는 쪽: Supabase 예약 실행 flush_site_revalidate() (20261206150000_site_revalidate.sql), 본문 { "tags": ["matches", ...] }
import { createHash, timingSafeEqual } from "node:crypto";
import { TAGS, type CacheTag } from "./cache-tags.ts";

const KNOWN = new Set<string>(Object.values(TAGS));

/** 호출 확인 값은 이보다 짧으면 설정 오류로 보고 모두 거절한다 (32바이트 hex = 64자) */
export const REVALIDATE_SECRET_MIN_LENGTH = 32;

/** 헤더 값과 설정 값이 같은지 — 길이와 내용이 새지 않게 해시를 같은 길이로 비교 */
export function revalidateSecretMatches(given: string | null, expected: string | undefined): boolean {
  if (!given || !expected || expected.length < REVALIDATE_SECRET_MIN_LENGTH) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** 본문의 태그 목록 — 아는 태그만, 중복 없이. 모양이 틀리거나 모르는 태그가 하나라도 있으면 null (아무것도 갱신하지 않음) */
export function parseRevalidateTags(body: unknown): CacheTag[] | null {
  if (typeof body !== "object" || body === null) return null;
  const tags = (body as { tags?: unknown }).tags;
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > KNOWN.size) return null;
  const out = new Set<CacheTag>();
  for (const t of tags) {
    if (typeof t !== "string" || !KNOWN.has(t)) return null;
    out.add(t as CacheTag);
  }
  return [...out];
}
