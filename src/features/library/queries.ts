import "server-only";
import { type LeetcodeProblem, loadLeetcodeCatalog } from "@/lib/knowledge/leetcode-catalog";
import type { LibraryKind } from "@/lib/library/content";
import { ADOPT_WINDOW_DAYS, type ItemState, itemState, unlockVia } from "@/lib/library/unlock";
import type { ServerClient } from "@/lib/supabase/server";
import { compareItems } from "./kind";

export type LibraryKindName = LibraryKind;

/** What anyone signed in may read of an item: never the body (see `loadLibraryItem`). */
export type Teaser = {
  id: string;
  slug: string;
  kind: LibraryKindName;
  title: string;
  summary: string;
  topic: string;
  related_leetcode: number[];
  version: number;
  /** The Hash Map pair every account starts with. */
  is_default: boolean;
};

const TEASER_COLUMNS =
  "id, slug, kind, title, summary, topic, related_leetcode, version, is_default";

type Copy = { kind: LibraryKindName; id: string; version: number; untouched: boolean };

/**
 * What the Library needs to know about the user: their Attempts on the problems the items name
 * (`numbers`), recalls, copies and this week's adoptions. Only those problems are read, so the
 * answer never depends on how many attempts the user has logged (a plain read stops at 1000 rows).
 */
async function loadUserState(supabase: ServerClient, numbers: number[]) {
  const since = new Date(Date.now() - ADOPT_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const [problems, recalls, templates, patterns, adoptions] = await Promise.all([
    supabase
      .from("problems")
      .select("id, name, leetcode_number, attempts(count)")
      .in("leetcode_number", numbers.length ? numbers : [-1]),
    supabase.from("library_recalls").select("library_item_id"),
    supabase
      .from("templates")
      .select("id, library_item_id, library_version, touched_at")
      .not("library_item_id", "is", null),
    supabase
      .from("patterns")
      .select("id, library_item_id, library_version, touched_at")
      .not("library_item_id", "is", null),
    supabase
      .from("library_adoptions")
      .select("created_at, unlock_via")
      .neq("unlock_via", "default")
      .gte("created_at", since),
  ]);
  for (const result of [problems, recalls, templates, patterns, adoptions])
    if (result.error) throw result.error;

  const problemByNumber = new Map<number, { id: string; name: string; attempts: number }>();
  for (const problem of problems.data ?? [])
    if (problem.leetcode_number !== null)
      problemByNumber.set(problem.leetcode_number, {
        id: problem.id,
        name: problem.name,
        attempts:
          (problemByNumber.get(problem.leetcode_number)?.attempts ?? 0) +
          (problem.attempts[0]?.count ?? 0),
      });
  const attempted = new Set(
    [...problemByNumber].filter(([, problem]) => problem.attempts > 0).map(([number]) => number),
  );

  const copies = new Map<string, Copy>();
  for (const [kind, rows] of [
    ["template", templates.data],
    ["pattern", patterns.data],
  ] as const)
    for (const row of rows ?? [])
      if (row.library_item_id)
        copies.set(row.library_item_id, {
          kind,
          id: row.id,
          version: row.library_version ?? 1,
          untouched: row.touched_at === null,
        });

  return {
    problemByNumber,
    attempted,
    recalled: new Set((recalls.data ?? []).map((row) => row.library_item_id)),
    copies,
    adoptedAt: (adoptions.data ?? []).map((row) => row.created_at),
  };
}

export type OverviewItem = Teaser & { state: ItemState };

/** The Library page: every published item with where the user stands. */
export async function loadLibraryOverview(supabase: ServerClient): Promise<OverviewItem[]> {
  const items = await supabase.from("library_items").select(TEASER_COLUMNS);
  if (items.error) throw items.error;
  const user = await loadUserState(supabase, [
    ...new Set((items.data as Teaser[]).flatMap((item) => item.related_leetcode)),
  ]);
  // The default Hash Map pair is already in every account: listing it would only be noise. It
  // stays reachable at its own URL, and shows again for an account that deleted the copy.
  return (items.data as Teaser[])
    .filter((item) => !(item.is_default && user.copies.has(item.id)))
    .sort(compareItems)
    .map((item) => ({
      ...item,
      state: itemState({
        copyVersion: user.copies.get(item.id)?.version ?? null,
        version: item.version,
        unlocked:
          unlockVia({
            related: item.related_leetcode,
            attempted: user.attempted,
            recalled: user.recalled.has(item.id),
          }) !== null,
      }),
    }));
}

export type ItemBody = {
  body: Record<string, string | null>;
  code: { title: string; language: string; code: string }[];
  version: number;
};

export type RelatedProblem = {
  number: number;
  title: string;
  /** Slug of LeetCode's own page. */
  slug: string | null;
  /** The user's Problem with that number, when there is one. */
  problemId: string | null;
  attempts: number;
};

export type LibraryItemPage = {
  item: Teaser;
  /** Null while locked. */
  full: ItemBody | null;
  via: "attempt" | "recall" | null;
  recallText: string | null;
  related: RelatedProblem[];
  copy: Copy | null;
  adoptedAt: string[];
};

export async function loadLibraryItem(
  supabase: ServerClient,
  slug: string,
): Promise<LibraryItemPage | null> {
  const { data: item, error } = await supabase
    .from("library_items")
    .select(TEASER_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  if (!item) return null;
  const teaser = item as Teaser;

  const [user, body, catalog, recall] = await Promise.all([
    loadUserState(supabase, teaser.related_leetcode),
    supabase.rpc("library_item_body", { p_slug: slug }),
    loadLeetcodeCatalog(),
    supabase
      .from("library_recalls")
      .select("recall_text")
      .eq("library_item_id", teaser.id)
      .maybeSingle(),
  ]);
  if (body.error) throw body.error;
  const byNumber = new Map<number, LeetcodeProblem>(catalog.map((entry) => [entry.number, entry]));
  const via = unlockVia({
    related: teaser.related_leetcode,
    attempted: user.attempted,
    recalled: user.recalled.has(teaser.id),
  });
  return {
    item: teaser,
    full: (body.data as ItemBody | null) ?? null,
    via,
    recallText: recall.data?.recall_text ?? null,
    related: teaser.related_leetcode.map((number) => {
      const entry = byNumber.get(number);
      const problem = user.problemByNumber.get(number);
      return {
        number,
        title: entry?.title ?? `LeetCode ${number}`,
        slug: entry?.slug ?? null,
        problemId: problem?.id ?? null,
        attempts: problem?.attempts ?? 0,
      };
    }),
    copy: user.copies.get(teaser.id) ?? null,
    adoptedAt: user.adoptedAt,
  };
}
