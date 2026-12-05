import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import type { EntityKind } from "@/lib/types";
import { orderSuggestions } from "./suggest";

export type EntityOption = {
  kind: EntityKind;
  id: string;
  title: string;
  detail?: string;
};

/** Options a kind-scoped picker lists. */
const KIND_LIMIT = 12;
/**
 * Same-Topic patterns ranked first, at most: their ids go into one request URL, where a few hundred
 * uuids no longer fit. Any beyond still show, without the boost.
 */
const MAX_SAME_TOPIC_PATTERNS = 100;

/** An `ilike` pattern matching `needle` anywhere, its wildcards escaped. */
export const likePattern = (needle: string) =>
  `%${needle.replace(/[%_]/g, (char) => `\\${char}`)}%`;

/** The kinds that have their own link row (Topics are picked in the Topic picker or the Links section). */
export const ROW_KINDS = ["problem", "template", "pattern"] as const;
export type RowKind = (typeof ROW_KINDS)[number];

type Candidate = EntityOption & { updatedAt: string; sameTopic: boolean };

export type KindSearch = {
  needle: string;
  /** Items sharing one of these Topics come first. */
  topics: string[];
  /** Ids left out (already linked), so they never take a place in the list. */
  skip: string[];
};

/**
 * Items of one kind for the link picker: matching `needle` (all of them when empty), those sharing
 * one of `topics` first, then the most recently updated. RLS limits every query to the viewer's rows.
 */
export async function searchKind(
  supabase: ServerClient,
  kind: RowKind,
  { needle, topics, skip }: KindSearch,
): Promise<EntityOption[]> {
  // Fetched with room for the skipped ones, which are dropped here rather than in a long filter.
  const limit = KIND_LIMIT + skip.length;
  const kept = <Row extends { id: string }>(rows: Row[]) =>
    rows.filter((row) => !skip.includes(row.id));
  const candidates = await loadCandidates(supabase, kind, needle, topics, limit);
  return orderSuggestions(kept(candidates), KIND_LIMIT).map(({ kind, id, title, detail }) => ({
    kind,
    id,
    title,
    ...(detail ? { detail } : {}),
  }));
}

async function loadCandidates(
  supabase: ServerClient,
  kind: RowKind,
  needle: string,
  topics: string[],
  limit: number,
): Promise<Candidate[]> {
  const like = likePattern(needle);
  const shares = (topicId: string | null) => topicId !== null && topics.includes(topicId);

  if (kind === "problem") {
    const number = /^\d+$/.test(needle) ? Number(needle) : null;
    const query = () => {
      const base = supabase
        .from("problems")
        .select("id, name, leetcode_number, topic_id, updated_at")
        .order("updated_at", { ascending: false })
        .limit(limit);
      return number !== null
        ? base.eq("leetcode_number", number)
        : needle
          ? base.ilike("name", like)
          : base;
    };
    const [recent, same] = await Promise.all([
      query(),
      topics.length ? query().in("topic_id", topics) : null,
    ]);
    return [...(recent.data ?? []), ...(same?.data ?? [])].map((row) => ({
      kind,
      id: row.id,
      title: row.name,
      detail: row.leetcode_number ? `#${row.leetcode_number}` : undefined,
      updatedAt: row.updated_at,
      sameTopic: shares(row.topic_id),
    }));
  }

  if (kind === "template") {
    const query = () =>
      supabase
        .from("templates")
        .select("id, name, topic_id, updated_at")
        .ilike("name", like)
        .order("updated_at", { ascending: false })
        .limit(limit);
    const [recent, same] = await Promise.all([
      query(),
      topics.length ? query().in("topic_id", topics) : null,
    ]);
    return [...(recent.data ?? []), ...(same?.data ?? [])].map((row) => ({
      kind,
      id: row.id,
      title: row.name,
      updatedAt: row.updated_at,
      sameTopic: shares(row.topic_id),
    }));
  }

  // A pattern's Topics are links; stored normalised, so "pattern" is always the a side.
  const linked = topics.length
    ? await supabase
        .from("links")
        .select("a_id")
        .eq("a_kind", "pattern")
        .eq("b_kind", "topic")
        .in("b_id", topics)
    : null;
  const sameIds = [...new Set((linked?.data ?? []).map((row) => row.a_id))].slice(
    0,
    MAX_SAME_TOPIC_PATTERNS,
  );
  const query = () =>
    supabase
      .from("patterns")
      .select("id, title, updated_at")
      .ilike("title", like)
      .order("updated_at", { ascending: false })
      .limit(limit);
  const [recent, same] = await Promise.all([
    query(),
    sameIds.length ? query().in("id", sameIds) : null,
  ]);
  return [...(recent.data ?? []), ...(same?.data ?? [])].map((row) => ({
    kind,
    id: row.id,
    title: row.title,
    updatedAt: row.updated_at,
    sameTopic: sameIds.includes(row.id),
  }));
}
