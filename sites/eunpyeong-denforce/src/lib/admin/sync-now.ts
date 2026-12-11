// 관리자 대시보드 › 자동 동기화 '지금 동기화' (D-103) — 작업 목록, 결과 해석, 화면 문구. 순수 (테스트: sync-now.test.ts)
// 서버 함수는 DB 함수 admin_sync_now 가 예약 실행과 같은 방법으로 부른다 — 호출 확인 값(Vault)은 DB 밖으로 나오지 않는다
// (20261205110000_admin_sync_now.sql). 같은 작업 1분에 한 번, 전체 10분에 20번 제한도 DB 가 막는다.
import { TAGS, type CacheTag } from "../cache-tags.ts";

/**
 * 작업 = 서버 함수 이름 (DB 함수의 CASE, admin_sync_requests.job check 와 같은 값).
 * tags: 그 함수가 쓰는 표를 읽는 공개 캐시 — 끝나면 updateTag 로 바로 새로 읽게 한다
 */
export const SYNC_JOBS = [
  // 포스팅, 릴스/영입/작별 기사, MATCH DAY 경기, 경기결과, 선수 추가/활동 끄기
  { job: "instagram-sync", label: "인스타그램", stateTable: "instagram_sync_state", tags: [TAGS.news, TAGS.postings, TAGS.matches, TAGS.players] },
  { job: "matchday-poster-sync", label: "매치데이 포스터", stateTable: "matchday_poster_sync_state", tags: [TAGS.matches] },
  // 경기 점수/득점자, 출전 줄/시즌 기록, 리그순위
  { job: "kfl-sync", label: "KFL 경기/순위", stateTable: "kfl_sync_state", tags: [TAGS.matches, TAGS.standings, TAGS.records] },
  // 경기 하이라이트/다시보기 칸
  { job: "kfl-video-sync", label: "KFL 영상", stateTable: "kfl_video_sync_state", tags: [TAGS.matches] },
  // 구단영상 글 (구단소식)
  { job: "club-video-sync", label: "구단 유튜브", stateTable: "club_video_sync_state", tags: [TAGS.news] },
] as const satisfies ReadonlyArray<{ job: string; label: string; stateTable: string; tags: readonly CacheTag[] }>;

export type SyncJobInfo = (typeof SYNC_JOBS)[number];
export type SyncJob = SyncJobInfo["job"];

/** 결과를 다시 읽는 간격과 기다리는 최대 시간 — 넘으면 '아직 진행 중' (서버 함수는 계속 돈다) */
export const SYNC_POLL_MS = 1500;
export const SYNC_WAIT_MS = 25_000;

export function isSyncJob(v: unknown): v is SyncJob {
  return typeof v === "string" && SYNC_JOBS.some((j) => j.job === v);
}

export function syncJobInfo(job: SyncJob): SyncJobInfo {
  return SYNC_JOBS.find((j) => j.job === job)!;
}

export type SyncOutcome =
  | { kind: "ok"; summary: string }
  /** 서버 함수가 이번에는 할 일이 없다고 돌려줌 (이미 실행 중, 멈춤, 확인할 때가 아님) */
  | { kind: "skipped"; reason: string }
  | { kind: "running" }
  | { kind: "error"; reason: string }
  /** all: 모든 작업 합친 제한(10분 20번)에 걸림 */
  | { kind: "cooldown"; seconds: number; all: boolean }
  | { kind: "denied" };

/** useActionState 상태 — 줄마다 따로 */
export type SyncNowState = { outcome?: SyncOutcome };

/** public.admin_sync_result() 한 줄 */
export type SyncResultRow = { done: boolean; status_code: number | null; timed_out: boolean | null; error_msg: string | null; body: string | null };

export const RUNNING: SyncOutcome = { kind: "running" };

const REASON_MAX = 120;

/** 화면에 넣을 짧은 글 — 줄바꿈/연속 공백을 한 칸으로, 길면 자른다 */
export function shortReason(s: string, max = REASON_MAX): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** admin_sync_now 호출 실패 → 결과 (DB 함수의 errcode/message 와 같은 값) */
export function startOutcome(error: { code?: string; message?: string } | null): SyncOutcome {
  const message = error?.message ?? "";
  if (error?.code === "42501") return { kind: "denied" };
  const cool = /^cooldown(_all)? (\d+)/.exec(message);
  if (cool) return { kind: "cooldown", seconds: Number(cool[2]), all: Boolean(cool[1]) };
  if (error?.code === "22023" || message === "unknown_job") return { kind: "error", reason: "알 수 없는 작업입니다." };
  if (message === "no_secret") return { kind: "error", reason: "호출 확인 값(Vault)이 없습니다." };
  // 함수가 아직 없음 (마이그레이션 적용 전)
  if (error?.code === "PGRST202") return { kind: "error", reason: "DB 에 동기화 기능이 아직 없습니다." };
  return { kind: "error", reason: "요청하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
}

type Body = Record<string, unknown>;

function parseBody(body: string | null): Body | null {
  if (!body) return null;
  try {
    const v: unknown = JSON.parse(body);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Body) : null;
  } catch {
    return null;
  }
}

const listCount = (v: unknown): number => (Array.isArray(v) ? v.length : 0);
const numberOf = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** 서버 함수 본문의 error 글 (문자열일 때만) */
function bodyError(b: Body | null): string | null {
  return typeof b?.error === "string" && b.error.trim() ? shortReason(b.error) : null;
}

/** 서버 함수가 할 일 없이 끝난 이유 (각 index.ts 의 skipped 값) */
function skippedReason(job: SyncJob, skipped: unknown): string {
  if (skipped === "already running" || skipped === "running") return "이미 다른 실행이 돌고 있습니다.";
  if (skipped === "paused") return "연맹 요청이 잠시 멈춤 상태입니다 (연맹 기록 수집에서 풀기).";
  if (job === "matchday-poster-sync") return "경기 날이 아니면 3시간마다 확인합니다.";
  return "이번에는 확인할 것이 없었습니다.";
}

/** 성공 본문 요약 — 모양을 모르면 빈 글 */
function okSummary(job: SyncJob, b: Body): string {
  switch (job) {
    case "instagram-sync": {
      const processed = numberOf(b.processed);
      const parts = [processed > 0 ? `새 게시물 ${processed}개` : "새 게시물 없음"];
      if (numberOf(b.review) > 0) parts.push(`확인 필요 ${numberOf(b.review)}개`);
      if (numberOf(b.errors) > 0) parts.push(`실패 ${numberOf(b.errors)}개`);
      return parts.join(", ");
    }
    case "matchday-poster-sync": {
      const n = listCount(b.applied);
      return n > 0 ? `포스터 ${n}개 연결` : "새 포스터 없음";
    }
    case "kfl-sync": {
      const n = listCount(b.actions);
      const parts = [n > 0 ? `결과기록지 ${n}개 확인` : "새 결과기록지 없음"];
      if (listCount(b.warnings) > 0) parts.push(`확인할 것 ${listCount(b.warnings)}개`);
      if (typeof b.budget === "string") parts.push("오늘 연맹 요청 한도에 닿음");
      return parts.join(", ");
    }
    case "kfl-video-sync": {
      const n = listCount(b.applied);
      return n > 0 ? `경기 영상 ${n}개 연결` : "새 영상 없음";
    }
    case "club-video-sync": {
      const n = listCount(b.applied);
      return n > 0 ? `구단영상 ${n}개 추가` : "새 영상 없음";
    }
  }
}

/** 2xx 본문 → 결과. 본문에 ok: false 면 실패 (키 없음, 폴더 없음 등은 200 으로 온다) */
export function bodyOutcome(job: SyncJob, body: string | null): SyncOutcome {
  const b = parseBody(body);
  if (!b) return { kind: "ok", summary: "" };
  if (b.ok === false) {
    if (b.status === "no_key") return { kind: "error", reason: "API 키가 설정되지 않았습니다." };
    if (b.status === "no_folder") return { kind: "error", reason: "포스터 폴더가 설정되지 않았습니다." };
    return { kind: "error", reason: bodyError(b) ?? "서버 함수가 실패를 알렸습니다." };
  }
  if (b.skipped !== undefined && b.skipped !== false) return { kind: "skipped", reason: skippedReason(job, b.skipped) };
  return { kind: "ok", summary: okSummary(job, b) };
}

/** admin_sync_result 한 줄 → 결과. 응답이 아직 없으면(또는 줄이 없으면) running */
export function resultOutcome(job: SyncJob, row: SyncResultRow | null): SyncOutcome {
  if (!row || !row.done) return RUNNING;
  if (row.timed_out) return { kind: "error", reason: "시간이 초과됐습니다. 서버 함수는 계속 돌고 있을 수 있습니다." };
  if (row.error_msg) return { kind: "error", reason: "서버 함수에 연결하지 못했습니다." };
  const status = row.status_code ?? 0;
  if (status >= 200 && status < 300) return bodyOutcome(job, row.body);
  if (status === 401) return { kind: "error", reason: "호출 확인 값이 맞지 않습니다." };
  return { kind: "error", reason: bodyError(parseBody(row.body)) ?? `응답 코드 ${status}` };
}

/** 기다릴 시간 — 1분 미만은 초, 넘으면 분 */
export function waitText(seconds: number): string {
  return seconds < 60 ? `${seconds}초` : `${Math.ceil(seconds / 60)}분`;
}

/** 줄 아래 결과 문구 */
export function syncOutcomeMessage(o: SyncOutcome): string {
  switch (o.kind) {
    case "ok":
      return `완료 — 사이트에 바로 반영됩니다${o.summary ? ` (${o.summary})` : ""}`;
    case "skipped":
      return `건너뜀 — ${o.reason}`;
    case "running":
      return "아직 진행 중 — 잠시 뒤 새로고침해 주세요";
    case "error":
      return `실패 — ${o.reason}`;
    case "cooldown":
      return o.all ? `요청이 많아요 — ${waitText(o.seconds)} 뒤 다시 눌러 주세요` : `1분 뒤 다시 누를 수 있어요 (${waitText(o.seconds)})`;
    case "denied":
      return "권한이 없습니다 — 최고 관리자/관리자만 누를 수 있어요";
  }
}

/** 공개 캐시를 새로 읽게 할 결과 — 끝났거나, 아직 도는 중(이미 쓴 것이 있을 수 있음) */
export function shouldUpdateTags(o: SyncOutcome): boolean {
  return o.kind === "ok" || o.kind === "running";
}
