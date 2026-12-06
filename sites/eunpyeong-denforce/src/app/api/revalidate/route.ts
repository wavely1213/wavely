// DB 가 공개 데이터를 바꾸면 그 캐시 태그를 바로 만료 — POST /api/revalidate (D-105)
// 부르는 쪽: Supabase 예약 실행(1분마다, 20261206150000_site_revalidate.sql). 동기화 함수/관리자/손 SQL 의 변경이 모두 여기로 온다.
// 호출 확인: 헤더 x-revalidate-secret = 환경변수 SITE_REVALIDATE_SECRET (서버 전용, NEXT_PUBLIC 아님 — Vault site_revalidate_secret 과 같은 값).
// 만료는 { expire: 0 }: 다음 방문자는 옛 사본 대신 새로 만든 화면을 받는다(updateTag 는 서버 액션에서만 쓸 수 있음).
import { revalidateTag } from "next/cache";
import { parseRevalidateTags, revalidateSecretMatches } from "@/lib/revalidate-request";

/** 본문 상한 — 태그 14개 JSON 은 300바이트 안팎 */
const MAX_BODY_BYTES = 4096;

export async function POST(request: Request) {
  const secret = process.env.SITE_REVALIDATE_SECRET;
  if (!secret) return Response.json({ ok: false, error: "not configured" }, { status: 503 });
  // 확인 값부터 — 틀리면 본문을 읽지 않는다
  if (!revalidateSecretMatches(request.headers.get("x-revalidate-secret"), secret)) return Response.json({ ok: false }, { status: 401 });

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return Response.json({ ok: false, error: "too large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, error: "bad json" }, { status: 400 });
  }
  const tags = parseRevalidateTags(body);
  if (!tags) return Response.json({ ok: false, error: "bad tags" }, { status: 400 });

  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  return Response.json({ ok: true, tags });
}
