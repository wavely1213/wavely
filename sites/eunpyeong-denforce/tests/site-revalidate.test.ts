// DB → 사이트 캐시 갱신 (D-105): 요청 검사 + 마이그레이션 트리거가 공개 읽기 표/태그와 맞는지
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TAGS } from "../src/lib/cache-tags.ts";
import { parseRevalidateTags, REVALIDATE_SECRET_MIN_LENGTH, revalidateSecretMatches } from "../src/lib/revalidate-request.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const migration = read("../supabase/migrations/20261206150000_site_revalidate.sql");

test("revalidateSecretMatches: 같은 값만, 설정이 없거나 짧으면 모두 거절", () => {
  const secret = "a".repeat(64);
  assert.equal(revalidateSecretMatches(secret, secret), true);
  assert.equal(revalidateSecretMatches(`${secret}x`, secret), false);
  assert.equal(revalidateSecretMatches("b".repeat(64), secret), false);
  assert.equal(revalidateSecretMatches(null, secret), false);
  assert.equal(revalidateSecretMatches("", secret), false);
  assert.equal(revalidateSecretMatches(secret, undefined), false);
  const short = "s".repeat(REVALIDATE_SECRET_MIN_LENGTH - 1);
  assert.equal(revalidateSecretMatches(short, short), false);
});

test("parseRevalidateTags: 아는 태그만 중복 없이, 하나라도 틀리면 null", () => {
  assert.deepEqual(parseRevalidateTags({ tags: ["matches", "standings", "matches"] }), ["matches", "standings"]);
  assert.deepEqual(parseRevalidateTags({ tags: ["content-items", "records"] }), ["content-items", "records"]);
  assert.equal(parseRevalidateTags({ tags: ["matches", "admin"] }), null);
  assert.equal(parseRevalidateTags({ tags: ["matches", 1] }), null);
  assert.equal(parseRevalidateTags({ tags: [] }), null);
  assert.equal(parseRevalidateTags({ tags: "matches" }), null);
  assert.equal(parseRevalidateTags({}), null);
  assert.equal(parseRevalidateTags(null), null);
  assert.equal(parseRevalidateTags(["matches"]), null);
  assert.equal(parseRevalidateTags({ tags: Array.from({ length: Object.keys(TAGS).length + 1 }, () => "matches") }), null);
});

test("마이그레이션 큐의 태그 목록 = cache-tags.ts TAGS", () => {
  const check = migration.match(/tag text primary key check \(tag in \(([\s\S]*?)\)\)/)?.[1];
  assert.ok(check);
  const listed = [...check.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed, Object.values(TAGS).sort());
});

/** 공개 읽기 표 → 캐시 태그 (src/lib/repo.ts 의 cacheTag). 뷰는 바탕 표로 */
const EXPECTED: Record<string, string[]> = {
  club_settings: ["club"],
  history_items: ["history"],
  national_team_alumni: ["alumni"],
  players: ["players"],
  staff: ["staff"],
  matches: ["matches", "records"],
  standings: ["standings"],
  news_posts: ["news"],
  postings: ["postings"],
  sponsors: ["sponsors"],
  site_content: ["content"],
  content_items: ["content-items"],
  team_crests: ["crests"],
  kfl_leagues: ["records"],
  match_appearances: ["records"],
  match_gk_conceded: ["records"],
  kfl_games: ["records"],
};
const VIEWS: Record<string, string[]> = {
  player_season_stats: ["match_appearances", "kfl_games", "kfl_leagues"],
  player_gk_season: ["match_gk_conceded", "matches"],
};

test("공개 읽기(db-source.ts)의 모든 표에 넣기/지우기 + 고치기 트리거, 태그가 맞음", () => {
  const source = read("../src/lib/data/db-source.ts");
  const readTables = new Set([...source.matchAll(/\.from\("([a-z_]+)"\)/g)].flatMap((m) => VIEWS[m[1]] ?? [m[1]]));
  assert.deepEqual([...readTables].sort(), Object.keys(EXPECTED).sort(), "새 공개 표를 읽으면 마이그레이션 트리거와 이 표를 함께 고칠 것");

  for (const [table, tags] of Object.entries(EXPECTED)) {
    const args = tags.map((t) => `'${t}'`).join(", ");
    const insDel = new RegExp(`create trigger site_revalidate_ins_del after insert or delete on public\\.${table} for each row execute function public\\.queue_site_revalidate\\(${args}\\);`);
    assert.match(migration, insDel, `${table} 넣기/지우기`);
    const upd = new RegExp(`create trigger site_revalidate_upd after update (of match_id )?on public\\.${table} for each row\\s+when \\([^\\n]+\\) execute function public\\.queue_site_revalidate\\(${args}\\);`);
    assert.match(migration, upd, `${table} 고치기`);
  }
  const triggers = [...migration.matchAll(/create trigger (\w+) after [a-z_ ]+? on public\.(\w+)/g)];
  assert.equal(triggers.length, Object.keys(EXPECTED).length * 2);
});

test("cache-tags 태그를 쓰는 곳은 repo.ts 의 cacheTag 와 같음 (공개 읽기 태그가 바뀌면 이 표도)", () => {
  const repo = read("../src/lib/repo.ts");
  const used = new Set([...repo.matchAll(/cacheTag\(TAGS\.(\w+)\)/g)].map((m) => TAGS[m[1] as keyof typeof TAGS]));
  const mapped = new Set(Object.values(EXPECTED).flat());
  assert.deepEqual([...used].sort(), [...mapped].sort());
});
