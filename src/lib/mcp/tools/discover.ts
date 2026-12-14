import "server-only";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { loadLinks } from "@/features/links/queries";
import { joinFields, type SuggestInput } from "@/features/links/suggest-input";
import { loadSuggestions } from "@/features/links/suggestions";
import type { McpContext } from "./context";
import { findGaps } from "./gaps";
import { dbFail, fail, ok } from "./result";
import { ITEM_KINDS, id, READ_ONLY } from "./schema";

/** Rows read per request, and requests at most, for Gaps (PostgREST pages of 1000). */
const PAGE = 1000;
const MAX_PAGES = 10;

/** Set when a read stopped at MAX_PAGES: the Gaps may then be wrong, and the answer says so. */
type Read<Row> = Row[] & { truncated?: boolean };

async function allRows<Row>(
  page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>,
): Promise<Read<Row>> {
  const rows: Read<Row> = [];
  for (let index = 0; index < MAX_PAGES; index++) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
  rows.truncated = true;
  return rows;
}

/** What the ranker reads of a stored item: its words, number, Topics and current links. */
async function suggestInput(
  ctx: McpContext,
  kind: (typeof ITEM_KINDS)[number],
  itemId: string,
): Promise<SuggestInput | null> {
  const links = await loadLinks(ctx.supabase, { kind, id: itemId });
  const refs = links.map((link) => ({ kind: link.kind, id: link.id }));
  const linkedTopics = links.filter((link) => link.kind === "topic").map((link) => link.id);
  if (kind === "template") {
    const [{ data }, { data: examples }] = await Promise.all([
      ctx.supabase.from("templates").select("*").eq("id", itemId).maybeSingle(),
      ctx.supabase.from("code_examples").select("title, code").eq("template_id", itemId),
    ]);
    if (!data) return null;
    return {
      kind,
      id: itemId,
      title: data.name,
      text: joinFields(
        data.signals,
        data.data_structures,
        data.time_complexity,
        data.space_complexity,
        data.variations,
        data.pitfalls,
        ...(examples ?? []).flatMap((example) => [example.title, example.code]),
      ),
      number: null,
      topicIds: data.topic_id ? [data.topic_id] : [],
      links: refs,
    };
  }
  if (kind === "pattern") {
    const { data } = await ctx.supabase
      .from("patterns")
      .select("title, rule, why, example, trap")
      .eq("id", itemId)
      .maybeSingle();
    if (!data) return null;
    return {
      kind,
      id: itemId,
      title: data.title,
      text: joinFields(data.rule, data.why, data.example, data.trap),
      number: null,
      topicIds: linkedTopics,
      links: refs,
    };
  }
  const [{ data }, { data: attempts }] = await Promise.all([
    ctx.supabase
      .from("problems")
      .select("name, leetcode_number, topic_id")
      .eq("id", itemId)
      .maybeSingle(),
    ctx.supabase.from("attempts").select("reflection").eq("problem_id", itemId),
  ]);
  if (!data) return null;
  return {
    kind,
    id: itemId,
    title: data.name,
    text: joinFields(...(attempts ?? []).map((attempt) => attempt.reflection)),
    number: data.leetcode_number,
    topicIds: data.topic_id ? [data.topic_id] : [],
    links: refs,
  };
}

export function registerDiscoverTools(server: McpServer, ctx: McpContext) {
  server.registerTool(
    "suggest_links",
    {
      title: "Suggest links",
      description:
        "LeetLog's own Suggested links for an item (the same local ranker as in the app's Editor): Topics, Templates, Patterns and Problems it is not linked to yet, best first. `strong` ones are the app's chips. Judge them yourself before linking.",
      inputSchema: { kind: z.enum(ITEM_KINDS), id },
      annotations: READ_ONLY,
    },
    async ({ kind, id: itemId }) => {
      const input = await suggestInput(ctx, kind, itemId);
      if (!input) return fail(`No ${kind} with that id.`);
      const suggestions = await loadSuggestions(ctx.supabase, ctx.userId, input);
      return ok(
        Object.fromEntries(
          Object.entries(suggestions).map(([group, list]) => [
            group,
            list.map(({ chip, detail, ...rest }) => ({
              ...rest,
              ...(detail ? { detail } : {}),
              strong: chip,
            })),
          ]),
        ),
      );
    },
  );

  server.registerTool(
    "find_gaps",
    {
      title: "Find Gaps",
      description:
        "What the user has not connected yet: attempted Problems linked to no Template or Pattern, Templates linked to no Problem, Patterns linked to nothing. Good starting points for suggest_links.",
      annotations: READ_ONLY,
    },
    async () => {
      try {
        const [problems, attempts, templates, patterns, links] = await Promise.all([
          allRows((from, to) =>
            ctx.supabase
              .from("problems")
              .select("id, name, leetcode_number")
              .order("id")
              .range(from, to),
          ),
          allRows((from, to) =>
            ctx.supabase.from("attempts").select("problem_id").order("id").range(from, to),
          ),
          allRows((from, to) =>
            ctx.supabase.from("templates").select("id, name").order("id").range(from, to),
          ),
          allRows((from, to) =>
            ctx.supabase.from("patterns").select("id, title").order("id").range(from, to),
          ),
          allRows((from, to) =>
            ctx.supabase
              .from("links")
              .select("a_kind, a_id, b_kind, b_id")
              .order("id")
              .range(from, to),
          ),
        ]);
        const truncated = [problems, attempts, templates, patterns, links].some(
          (rows) => rows.truncated,
        );
        return ok({
          ...findGaps({
            problems,
            attempted: new Set(attempts.map((row) => row.problem_id)),
            templates,
            patterns,
            links,
          }),
          ...(truncated ? { truncated: "Too much to read at once: some Gaps may be wrong." } : {}),
        });
      } catch (error) {
        return dbFail(error as { message: string });
      }
    },
  );
}
