import "server-only";
import { chipMatches, type MatchItem, pickerMatches, rankMatches } from "@/lib/matching";
import type { ServerClient } from "@/lib/supabase/server";
import type { EntityKind } from "@/lib/types";
import type { SuggestInput, Suggestion, Suggestions } from "./suggest-input";

/** Suggestions per kind, at most: the picker's Suggested group. */
const SUGGESTED = 5;

/** Candidates read per kind, the most recently changed first. */
const LIMITS = { topic: 200, template: 500, pattern: 500, problem: 1000 } as const;
/** Code examples and reflections read, at most, and the characters kept of each item's. */
const MAX_EXAMPLES = 1500;
const MAX_REFLECTIONS = 2000;
const CODE_CHARS = 2000;
const REFLECTION_CHARS = 1000;
/** Links read for the link graph, at most (PostgREST pages of 1000). */
const LINK_PAGES = 5;
const PAGE = 1000;

/** Appends `text` to the entry of `key`, up to `max` characters in all. */
function appendCapped(map: Map<string, string>, key: string, text: string | null, max: number) {
  if (!text) return;
  const current = map.get(key) ?? "";
  if (current.length >= max) return;
  map.set(key, `${current}\n${text}`.slice(0, max));
}

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join("\n");

/**
 * Candidates read for a user, kept briefly: while someone types, requests come every few hundred
 * ms and only the query changes. Rows changed meanwhile show up after `FRESH_MS`; what the item
 * links to comes with each request, so a new link is never suggested again.
 */
const recent = new Map<string, { at: number; items: Promise<MatchItem[]> }>();
const FRESH_MS = 20_000;
const MAX_USERS = 500;

function candidatesOf(supabase: ServerClient, userId: string): Promise<MatchItem[]> {
  const now = Date.now();
  const kept = recent.get(userId);
  if (kept && now - kept.at < FRESH_MS) return kept.items;
  if (recent.size >= MAX_USERS) recent.clear();
  const items = loadCandidates(supabase);
  recent.set(userId, { at: now, items });
  // A failed read is not kept.
  items.catch(() => recent.delete(userId));
  return items;
}

/**
 * The viewer's Topics, Templates, Patterns and Problems ranked against the item being edited (RLS
 * limits every query to the viewer's rows). Leaves out the item, its Topics and its links.
 */
export async function loadSuggestions(
  supabase: ServerClient,
  userId: string,
  input: SuggestInput,
): Promise<Suggestions> {
  const items = await candidatesOf(supabase, userId);
  const topicName = new Map(
    items.filter((item) => item.kind === "topic").map((item) => [item.id, item.title]),
  );
  const ranked = rankMatches(
    {
      title: input.title,
      text: input.text,
      number: input.number,
      topics: input.topicIds.flatMap((id) => {
        const name = topicName.get(id);
        return name === undefined ? [] : [{ id, name }];
      }),
      links: input.links.map((link) => `${link.kind}:${link.id}`),
      ...(input.id ? { self: { kind: input.kind, id: input.id } } : {}),
    },
    items,
    { limit: SUGGESTED },
  );
  const numbers = new Map(
    items.filter((item) => item.number).map((item) => [item.id, item.number]),
  );
  const options = (kind: EntityKind): Suggestion[] => {
    // Every strong one: the browser drops what got linked meanwhile, then shows the first 3.
    const chips = new Set(chipMatches(ranked[kind], SUGGESTED).map((match) => match.id));
    return pickerMatches(ranked[kind]).map((match) => {
      const number = kind === "problem" ? numbers.get(match.id) : undefined;
      return {
        kind,
        id: match.id,
        title: match.title,
        ...(number ? { detail: `#${number}` } : {}),
        chip: chips.has(match.id),
      };
    });
  };
  return {
    topic: options("topic"),
    template: options("template"),
    pattern: options("pattern"),
    problem: options("problem"),
  };
}

/** The viewer's rows as matcher items, bounded per kind. */
async function loadCandidates(supabase: ServerClient): Promise<MatchItem[]> {
  const [topics, templates, examples, patterns, problems, attempts, links] = await Promise.all([
    supabase.from("topics").select("id, name").order("position").limit(LIMITS.topic),
    supabase
      .from("templates")
      .select(
        "id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls",
      )
      .order("updated_at", { ascending: false })
      .limit(LIMITS.template),
    supabase
      .from("code_examples")
      .select("template_id, title, code")
      .order("position")
      .limit(MAX_EXAMPLES),
    supabase
      .from("patterns")
      .select("id, title, rule, why, example, trap")
      .order("updated_at", { ascending: false })
      .limit(LIMITS.pattern),
    supabase
      .from("problems")
      .select("id, name, leetcode_number, topic_id")
      .order("updated_at", { ascending: false })
      .limit(LIMITS.problem),
    supabase
      .from("attempts")
      .select("problem_id, reflection")
      .not("reflection", "is", null)
      .order("attempted_on", { ascending: false })
      .limit(MAX_REFLECTIONS),
    loadLinkRows(supabase),
  ]);
  for (const result of [topics, templates, examples, patterns, problems, attempts]) {
    if (result.error) throw result.error;
  }

  const topicName = new Map((topics.data ?? []).map((topic) => [topic.id, topic.name]));
  const topicRef = (id: string | null) => {
    const name = id ? topicName.get(id) : undefined;
    return id && name !== undefined ? [{ id, name }] : [];
  };

  // Each item's neighbours in the link graph, and a Pattern's Topics (they are links).
  const neighbours = new Map<string, string[]>();
  const patternTopics = new Map<string, string[]>();
  const addNeighbour = (from: string, to: string) => {
    const list = neighbours.get(from) ?? [];
    list.push(to);
    neighbours.set(from, list);
  };
  for (const row of links) {
    const a = `${row.a_kind}:${row.a_id}`;
    const b = `${row.b_kind}:${row.b_id}`;
    addNeighbour(a, b);
    addNeighbour(b, a);
    if (row.a_kind === "pattern" && row.b_kind === "topic") {
      patternTopics.set(row.a_id, [...(patternTopics.get(row.a_id) ?? []), row.b_id]);
    }
  }

  const code = new Map<string, string>();
  for (const row of examples.data ?? []) {
    appendCapped(code, row.template_id, join(row.title, row.code), CODE_CHARS);
  }
  const reflections = new Map<string, string>();
  for (const row of attempts.data ?? []) {
    appendCapped(reflections, row.problem_id, row.reflection, REFLECTION_CHARS);
  }

  return [
    ...(topics.data ?? []).map(
      (row): MatchItem => ({ kind: "topic", id: row.id, title: row.name }),
    ),
    ...(templates.data ?? []).map(
      (row): MatchItem => ({
        kind: "template",
        id: row.id,
        title: row.name,
        text: join(
          row.signals,
          row.data_structures,
          row.time_complexity,
          row.space_complexity,
          row.variations,
          row.pitfalls,
          code.get(row.id),
        ),
        topics: topicRef(row.topic_id),
        links: neighbours.get(`template:${row.id}`),
      }),
    ),
    ...(patterns.data ?? []).map(
      (row): MatchItem => ({
        kind: "pattern",
        id: row.id,
        title: row.title,
        text: join(row.rule, row.why, row.example, row.trap),
        topics: (patternTopics.get(row.id) ?? []).flatMap(topicRef),
        links: neighbours.get(`pattern:${row.id}`),
      }),
    ),
    ...(problems.data ?? []).map(
      (row): MatchItem => ({
        kind: "problem",
        id: row.id,
        title: row.name,
        number: row.leetcode_number,
        text: reflections.get(row.id),
        topics: topicRef(row.topic_id),
        links: neighbours.get(`problem:${row.id}`),
      }),
    ),
  ];
}

async function loadLinkRows(supabase: ServerClient) {
  const rows: { a_kind: EntityKind; a_id: string; b_kind: EntityKind; b_id: string }[] = [];
  for (let page = 0; page < LINK_PAGES; page++) {
    const { data, error } = await supabase
      .from("links")
      .select("a_kind, a_id, b_kind, b_id")
      .order("id")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return rows;
}
