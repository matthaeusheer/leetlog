import "server-only";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type LinkedEntity, loadLinks } from "@/features/links/queries";
import { likePattern } from "@/features/links/search";
import type { EntityRef } from "@/lib/links";
import type { McpContext } from "./context";
import { dbFail, fail, ok } from "./result";
import { ITEM_KINDS, id, READ_ONLY } from "./schema";

/** A link as an Agent reads it: what it is and what it is called. */
export const linkView = (link: LinkedEntity) => ({
  kind: link.kind,
  id: link.id,
  title: link.title,
  ...(link.number ? { leetcode_number: link.number } : {}),
  ...(link.difficulty ? { difficulty: link.difficulty } : {}),
});

const links = async (ctx: McpContext, ref: EntityRef) =>
  (await loadLinks(ctx.supabase, ref)).map(linkView);

async function topicNames(ctx: McpContext): Promise<Map<string, string>> {
  const { data, error } = await ctx.supabase.from("topics").select("id, name");
  if (error) throw error;
  return new Map(data.map((row) => [row.id, row.name]));
}

const topicOf = (names: Map<string, string>, topicId: string | null) =>
  topicId ? { id: topicId, name: names.get(topicId) ?? null } : null;

/** The most search hits per kind. */
const HITS = 10;

export function registerReadTools(server: McpServer, ctx: McpContext) {
  server.registerTool(
    "list_topics",
    {
      title: "List Topics",
      description:
        "The user's Topics (categories such as Graphs or Two Pointers), in their order. Templates and Problems have one Topic; a Pattern links to several.",
      annotations: READ_ONLY,
    },
    async () => {
      const { data, error } = await ctx.supabase
        .from("topics")
        .select("id, name, position")
        .order("position");
      return error ? dbFail(error) : ok(data.map(({ id, name }) => ({ id, name })));
    },
  );

  server.registerTool(
    "list_items",
    {
      title: "List Templates, Patterns or Problems",
      description:
        "Every Template, Pattern or Problem of the user (titles and ids, no content), optionally of one Topic. Use get_template / get_pattern / get_problem for the content.",
      inputSchema: {
        kind: z.enum(ITEM_KINDS),
        topic_id: id.optional().describe("Only items of this Topic."),
        limit: z.number().int().min(1).max(500).default(200),
      },
      annotations: READ_ONLY,
    },
    async ({ kind, topic_id, limit }) => {
      const names = await topicNames(ctx);
      if (kind === "template") {
        let query = ctx.supabase.from("templates").select("id, name, topic_id").order("name");
        if (topic_id) query = query.eq("topic_id", topic_id);
        const { data, error } = await query.limit(limit);
        if (error) return dbFail(error);
        return ok(
          data.map((row) => ({ id: row.id, name: row.name, topic: topicOf(names, row.topic_id) })),
        );
      }
      if (kind === "problem") {
        let query = ctx.supabase
          .from("problems")
          .select("id, name, leetcode_number, difficulty, topic_id")
          .order("updated_at", { ascending: false });
        if (topic_id) query = query.eq("topic_id", topic_id);
        const { data, error } = await query.limit(limit);
        if (error) return dbFail(error);
        return ok(
          data.map((row) => ({
            id: row.id,
            name: row.name,
            leetcode_number: row.leetcode_number,
            difficulty: row.difficulty,
            topic: topicOf(names, row.topic_id),
          })),
        );
      }
      // A Pattern's Topics are its links to Topics.
      let ids: string[] | null = null;
      if (topic_id) {
        ids = (await loadLinks(ctx.supabase, { kind: "topic", id: topic_id }))
          .filter((link) => link.kind === "pattern")
          .map((link) => link.id);
        if (!ids.length) return ok([]);
      }
      let query = ctx.supabase.from("patterns").select("id, title, rule").order("title");
      if (ids) query = query.in("id", ids);
      const { data, error } = await query.limit(limit);
      return error ? dbFail(error) : ok(data);
    },
  );

  server.registerTool(
    "search",
    {
      title: "Search the log",
      description:
        "Finds Templates, Patterns and Problems by words in their title or text (code examples and Attempt reflections included), or a Problem by its LeetCode number.",
      inputSchema: {
        query: z.string().trim().min(1).max(200),
        kinds: z.array(z.enum(ITEM_KINDS)).optional().describe("Only these kinds; all by default."),
      },
      annotations: READ_ONLY,
    },
    async ({ query, kinds }) => {
      const want = new Set(kinds?.length ? kinds : ITEM_KINDS);
      const like = likePattern(query);
      const words = { type: "websearch", config: "simple" } as const;
      const hits: { kind: string; id: string; title: string; leetcode_number?: number | null }[] =
        [];
      const add = (kind: string, rows: { id: string; title: string; number?: number | null }[]) => {
        for (const row of rows) {
          if (hits.some((hit) => hit.id === row.id)) continue;
          hits.push({
            kind,
            id: row.id,
            title: row.title,
            ...(row.number !== undefined ? { leetcode_number: row.number } : {}),
          });
        }
      };
      if (want.has("problem")) {
        const number = /^\d+$/.test(query) ? Number(query) : null;
        const columns = "id, name, leetcode_number";
        const [byName, byText, byReflection] = await Promise.all([
          number !== null
            ? ctx.supabase.from("problems").select(columns).eq("leetcode_number", number)
            : ctx.supabase.from("problems").select(columns).ilike("name", like).limit(HITS),
          ctx.supabase.from("problems").select(columns).textSearch("fts", query, words).limit(HITS),
          ctx.supabase
            .from("attempts")
            .select("problem_id, problems(id, name, leetcode_number)")
            .textSearch("fts", query, words)
            .limit(HITS),
        ]);
        const asHit = (row: { id: string; name: string; leetcode_number: number | null }) => ({
          id: row.id,
          title: row.name,
          number: row.leetcode_number,
        });
        add("problem", (byName.data ?? []).map(asHit));
        add("problem", (byText.data ?? []).map(asHit));
        add(
          "problem",
          (byReflection.data ?? []).flatMap((row) => (row.problems ? [asHit(row.problems)] : [])),
        );
      }
      if (want.has("template")) {
        const [byName, byText, byCode] = await Promise.all([
          ctx.supabase.from("templates").select("id, name").ilike("name", like).limit(HITS),
          ctx.supabase
            .from("templates")
            .select("id, name")
            .textSearch("fts", query, words)
            .limit(HITS),
          ctx.supabase
            .from("code_examples")
            .select("templates(id, name)")
            .textSearch("fts", query, words)
            .limit(HITS),
        ]);
        const asHit = (row: { id: string; name: string }) => ({ id: row.id, title: row.name });
        add("template", (byName.data ?? []).map(asHit));
        add("template", (byText.data ?? []).map(asHit));
        add(
          "template",
          (byCode.data ?? []).flatMap((row) => (row.templates ? [asHit(row.templates)] : [])),
        );
      }
      if (want.has("pattern")) {
        const [byTitle, byText] = await Promise.all([
          ctx.supabase.from("patterns").select("id, title").ilike("title", like).limit(HITS),
          ctx.supabase
            .from("patterns")
            .select("id, title")
            .textSearch("fts", query, words)
            .limit(HITS),
        ]);
        add("pattern", byTitle.data ?? []);
        add("pattern", byText.data ?? []);
      }
      return ok(hits);
    },
  );

  server.registerTool(
    "get_template",
    {
      title: "Read a Template",
      description:
        "A Template with all its fields (Markdown), its code examples and its links. `version` is needed to update it.",
      inputSchema: { id },
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const [template, examples] = await Promise.all([
        ctx.supabase.from("templates").select("*").eq("id", id).maybeSingle(),
        ctx.supabase
          .from("code_examples")
          .select("id, title, language, code, position")
          .eq("template_id", id)
          .order("position"),
      ]);
      if (template.error) return dbFail(template.error);
      if (!template.data) return fail("No Template with that id.");
      if (examples.error) return dbFail(examples.error);
      const row = template.data;
      const names = await topicNames(ctx);
      return ok({
        id: row.id,
        version: row.updated_at,
        name: row.name,
        topic: topicOf(names, row.topic_id),
        signals: row.signals,
        data_structures: row.data_structures,
        time_complexity: row.time_complexity,
        space_complexity: row.space_complexity,
        variations: row.variations,
        pitfalls: row.pitfalls,
        code_examples: examples.data,
        links: await links(ctx, { kind: "template", id }),
      });
    },
  );

  server.registerTool(
    "get_pattern",
    {
      title: "Read a Pattern",
      description:
        "A Pattern with all its fields (Markdown) and its links (its Topics among them). `version` is needed to update it.",
      inputSchema: { id },
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const { data, error } = await ctx.supabase
        .from("patterns")
        .select("id, title, rule, why, example, trap, updated_at")
        .eq("id", id)
        .maybeSingle();
      if (error) return dbFail(error);
      if (!data) return fail("No Pattern with that id.");
      const { updated_at, ...fields } = data;
      return ok({
        ...fields,
        version: updated_at,
        links: await links(ctx, { kind: "pattern", id }),
      });
    },
  );

  server.registerTool(
    "get_problem",
    {
      title: "Read a Problem",
      description:
        "A Problem with its Attempts (newest first: date, minutes, outcome, reflection, redo date, and the code Submissions of that sitting in time order: verdict, language, tests passed, runtime; no code) and its links. By id or LeetCode number. Failed verdicts and low test counts show where the user struggled: read such an Attempt with get_attempt for the code.",
      inputSchema: {
        id: id.optional(),
        leetcode_number: z.number().int().positive().optional(),
      },
      annotations: READ_ONLY,
    },
    async ({ id, leetcode_number }) => {
      if (!id && leetcode_number === undefined) return fail("Give an id or a leetcode_number.");
      let query = ctx.supabase
        .from("problems")
        .select("id, name, leetcode_number, url, difficulty, topic_id");
      query = id ? query.eq("id", id) : query.eq("leetcode_number", leetcode_number as number);
      const { data, error } = await query.maybeSingle();
      if (error) return dbFail(error);
      if (!data) return fail("No such Problem in the log.");
      const [attempts, names] = await Promise.all([
        ctx.supabase
          .from("attempts")
          .select(
            "id, attempted_on, time_taken_min, solved, reflection, redo_on, submissions(id, submitted_at, status, language, passed_tests, total_tests, runtime_ms)",
          )
          .eq("problem_id", data.id)
          .order("attempted_on", { ascending: false })
          .order("submitted_at", { referencedTable: "submissions" }),
        topicNames(ctx),
      ]);
      if (attempts.error) return dbFail(attempts.error);
      const { topic_id, ...fields } = data;
      return ok({
        ...fields,
        topic: topicOf(names, topic_id),
        attempts: attempts.data,
        links: await links(ctx, { kind: "problem", id: data.id }),
      });
    },
  );
  server.registerTool(
    "get_attempt",
    {
      title: "Read an Attempt",
      description:
        "An Attempt (date, minutes, outcome, reflection, redo date, its Problem) with every code Submission of that sitting in time order, in full: code, language, verdict, tests passed, runtime and memory, the failing test (input, output, expected) or the error. Shows where the user struggled and what the mistake was. Attempt ids come from get_problem.",
      inputSchema: { id },
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const { data, error } = await ctx.supabase
        .from("attempts")
        .select(
          "id, attempted_on, time_taken_min, solved, reflection, redo_on, problems(id, name, leetcode_number), submissions(id, submitted_at, site, status, language, code, passed_tests, total_tests, runtime_ms, runtime_percentile, memory_kb, memory_percentile, failed_input, actual_output, expected_output, error_message)",
        )
        .eq("id", id)
        .order("submitted_at", { referencedTable: "submissions" })
        .maybeSingle();
      if (error) return dbFail(error);
      if (!data) return fail("No Attempt with that id.");
      const { problems, submissions, ...attempt } = data;
      return ok({ ...attempt, problem: problems, submissions });
    },
  );
}
