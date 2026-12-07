import "server-only";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { insertLinks, refsExist } from "@/features/links/insert";
import { exampleRows } from "@/features/templates/examples";
import { saveAttempt, saveProblemWithAttempt } from "@/features/tracker/save-rows";
import { DEFAULT_LANGUAGE } from "@/lib/code-languages";
import { DIFFICULTIES, SOLVE_STATUSES } from "@/lib/enums";
import { newId } from "@/lib/id";
import { normalizeLink } from "@/lib/links";
import type { Attempt, Problem } from "@/lib/types";
import type { McpContext } from "./context";
import { dbFail, fail, ok } from "./result";
import { DESTRUCTIVE, entityRef, id, markdown, WRITES } from "./schema";

/** Every page that shows what a tool may have changed. */
function refresh() {
  revalidatePath("/", "layout");
}

const date = z.iso.date().describe("YYYY-MM-DD");

/** A Problem's link: a web address only, as the database checks (`problems_url_http`). */
const webUrl = z.url({ protocol: /^https?$/ }).max(2048);

const TEMPLATE_FIELDS = {
  topic_id: id.nullable().optional().describe("Its one Topic; null for none."),
  signals: markdown().describe("When to reach for it."),
  data_structures: markdown(),
  time_complexity: markdown(),
  space_complexity: markdown(),
  variations: markdown().describe("Extensions and variants, e.g. learned from a new Problem."),
  pitfalls: markdown(),
};

const PATTERN_FIELDS = {
  why: markdown(),
  example: markdown(),
  trap: markdown(),
};

/** Blank text is stored as null, as in the Editor; fields not given are left out. */
function patch<T extends Record<string, unknown>>(fields: T): Partial<T> {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    row[key] = typeof value === "string" ? (value.trim() ? value : null) : value;
  }
  return row as Partial<T>;
}

const STALE =
  "Changed since you read it (maybe in the app). Read it again, apply your change to the new version, and retry.";

/** Why a versioned update matched nothing: gone, or changed since it was read. */
async function notUpdated(ctx: McpContext, table: "templates" | "patterns", rowId: string) {
  const { count } = await ctx.supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("id", rowId);
  return fail(count ? STALE : "Not found.");
}

/**
 * Moves a Template's version on after its code examples changed: an Editor open on the old version
 * then refuses to save over them, instead of dropping the new example (ADR 0019).
 */
async function touchTemplate(ctx: McpContext, templateId: string) {
  const { data } = await ctx.supabase
    .from("templates")
    .select("name")
    .eq("id", templateId)
    .maybeSingle();
  if (!data) return null;
  const { data: row } = await ctx.supabase
    .from("templates")
    .update({ name: data.name })
    .eq("id", templateId)
    .select("updated_at")
    .single();
  return row?.updated_at ?? null;
}

export function registerWriteTools(server: McpServer, ctx: McpContext) {
  server.registerTool(
    "create_template",
    {
      title: "Create a Template",
      description:
        "A new Template (a reusable solution skeleton), with code examples and links if given. Fields are Markdown.",
      inputSchema: {
        name: z.string().trim().min(1).max(200),
        ...TEMPLATE_FIELDS,
        code_examples: z
          .array(
            z.object({
              title: z.string().max(200),
              code: z.string().max(100_000),
              language: z.string().max(100).default(DEFAULT_LANGUAGE),
            }),
          )
          .max(20)
          .optional(),
        links: z.array(entityRef).max(50).optional(),
      },
      annotations: WRITES,
    },
    async ({ code_examples = [], links = [], ...fields }) => {
      const { data, error } = await ctx.supabase
        .from("templates")
        .insert({ ...patch(fields), name: fields.name })
        .select("id, updated_at")
        .single();
      if (error) return dbFail(error, "A Template with that name already exists.");
      const rows = exampleRows(data.id, code_examples);
      const failed =
        (rows.length
          ? (await ctx.supabase.from("code_examples").insert(rows)).error?.message
          : null) ?? (await insertLinks(ctx.supabase, { kind: "template", id: data.id }, links));
      if (failed) {
        // All or nothing, as in the app.
        await ctx.supabase.from("templates").delete().eq("id", data.id);
        return fail(failed);
      }
      refresh();
      return ok({ id: data.id, version: data.updated_at });
    },
  );

  server.registerTool(
    "update_template",
    {
      title: "Update a Template",
      description:
        "Changes only the fields given; the others stay. Needs `version` from get_template: if the Template changed since, nothing is saved. To extend a field, send its whole new text.",
      inputSchema: {
        id,
        version: z.string().describe("`version` from get_template."),
        name: z.string().trim().min(1).max(200).optional(),
        ...TEMPLATE_FIELDS,
      },
      annotations: DESTRUCTIVE,
    },
    async ({ id: templateId, version, ...fields }) => {
      const row = patch(fields);
      if (!Object.keys(row).length) return fail("Nothing to change.");
      const { data, error } = await ctx.supabase
        .from("templates")
        .update(row)
        .eq("id", templateId)
        .eq("updated_at", version)
        .select("updated_at");
      if (error) return dbFail(error, "A Template with that name already exists.");
      if (!data.length) return notUpdated(ctx, "templates", templateId);
      refresh();
      return ok({ id: templateId, version: data[0]?.updated_at });
    },
  );

  server.registerTool(
    "add_code_example",
    {
      title: "Add a code example",
      description: "Adds a code example at the end of a Template's examples.",
      inputSchema: {
        template_id: id,
        title: z.string().max(200),
        code: z.string().min(1).max(100_000),
        language: z.string().max(100).default(DEFAULT_LANGUAGE),
      },
      annotations: WRITES,
    },
    async ({ template_id, title, code, language }) => {
      // The foreign key ignores RLS: only the user's own Template may get the example.
      if (!(await refsExist(ctx.supabase, [{ kind: "template", id: template_id }]))) {
        return fail("No Template with that id.");
      }
      const { data: last, error: readError } = await ctx.supabase
        .from("code_examples")
        .select("position")
        .eq("template_id", template_id)
        .order("position", { ascending: false })
        .limit(1);
      if (readError) return dbFail(readError);
      const position = (last[0]?.position ?? -1) + 1;
      const [row] = exampleRows(template_id, [{ title, code, language }]);
      const { error } = await ctx.supabase
        .from("code_examples")
        .insert({ ...(row as NonNullable<typeof row>), position });
      if (error) return error.code === "23503" ? fail("No Template with that id.") : dbFail(error);
      const version = await touchTemplate(ctx, template_id);
      refresh();
      return ok({ id: row?.id, template_version: version });
    },
  );

  server.registerTool(
    "update_code_example",
    {
      title: "Update a code example",
      description: "Changes the title, code or language of one code example.",
      inputSchema: {
        id,
        title: z.string().max(200).optional(),
        code: z.string().min(1).max(100_000).optional(),
        language: z.string().max(100).optional(),
      },
      annotations: DESTRUCTIVE,
    },
    async ({ id: exampleId, ...fields }) => {
      const row: { title?: string; code?: string; language?: string } = {};
      if (fields.title !== undefined) row.title = fields.title;
      if (fields.code !== undefined) row.code = fields.code;
      if (fields.language !== undefined) row.language = fields.language;
      if (!Object.keys(row).length) return fail("Nothing to change.");
      const { data, error } = await ctx.supabase
        .from("code_examples")
        .update(row)
        .eq("id", exampleId)
        .select("template_id");
      if (error) return dbFail(error);
      if (!data[0]) return fail("No code example with that id.");
      const version = await touchTemplate(ctx, data[0].template_id);
      refresh();
      return ok({ id: exampleId, template_version: version });
    },
  );

  server.registerTool(
    "delete_code_example",
    {
      title: "Delete a code example",
      inputSchema: { id },
      annotations: DESTRUCTIVE,
    },
    async ({ id: exampleId }) => {
      const { data, error } = await ctx.supabase
        .from("code_examples")
        .delete()
        .eq("id", exampleId)
        .select("template_id");
      if (error) return dbFail(error);
      if (!data[0]) return fail("No code example with that id.");
      await touchTemplate(ctx, data[0].template_id);
      refresh();
      return ok({ deleted: exampleId });
    },
  );

  server.registerTool(
    "create_pattern",
    {
      title: "Create a Pattern",
      description:
        "A new Pattern (a rule of thumb: the rule, why it works, an example, the trap). Link it to Topics with `links`.",
      inputSchema: {
        title: z.string().trim().min(1).max(200),
        rule: z.string().trim().min(1).max(20_000),
        ...PATTERN_FIELDS,
        links: z.array(entityRef).max(50).optional(),
      },
      annotations: WRITES,
    },
    async ({ links = [], ...fields }) => {
      const { data, error } = await ctx.supabase
        .from("patterns")
        .insert({ ...patch(fields), title: fields.title, rule: fields.rule })
        .select("id, updated_at")
        .single();
      if (error) return dbFail(error, "A Pattern with that title already exists.");
      const failed = await insertLinks(ctx.supabase, { kind: "pattern", id: data.id }, links);
      if (failed) {
        await ctx.supabase.from("patterns").delete().eq("id", data.id);
        return fail(failed);
      }
      refresh();
      return ok({ id: data.id, version: data.updated_at });
    },
  );

  server.registerTool(
    "update_pattern",
    {
      title: "Update a Pattern",
      description:
        "Changes only the fields given. Needs `version` from get_pattern: if the Pattern changed since, nothing is saved.",
      inputSchema: {
        id,
        version: z.string().describe("`version` from get_pattern."),
        title: z.string().trim().min(1).max(200).optional(),
        rule: z.string().trim().min(1).max(20_000).optional(),
        ...PATTERN_FIELDS,
      },
      annotations: DESTRUCTIVE,
    },
    async ({ id: patternId, version, ...fields }) => {
      const row = patch(fields);
      if (!Object.keys(row).length) return fail("Nothing to change.");
      const { data, error } = await ctx.supabase
        .from("patterns")
        .update(row)
        .eq("id", patternId)
        .eq("updated_at", version)
        .select("updated_at");
      if (error) return dbFail(error, "A Pattern with that title already exists.");
      if (!data.length) return notUpdated(ctx, "patterns", patternId);
      refresh();
      return ok({ id: patternId, version: data[0]?.updated_at });
    },
  );

  server.registerTool(
    "log_attempt",
    {
      title: "Log an Attempt",
      description:
        "Logs an Attempt at a Problem already in the log (`problem_id`), or at a new one (`problem`; a LeetCode number already in the log is reused). Outcome: Yes, With hints, With solutions or No.",
      inputSchema: {
        problem_id: id.optional(),
        problem: z
          .object({
            name: z.string().trim().min(1).max(200),
            leetcode_number: z.number().int().positive().nullable().optional(),
            url: webUrl.nullable().optional(),
            difficulty: z.enum(DIFFICULTIES).nullable().optional(),
            topic_id: id.nullable().optional(),
          })
          .optional(),
        attempted_on: date
          .optional()
          .describe(
            "The user's local date, YYYY-MM-DD. Without it: today in UTC, which may not be the user's day.",
          ),
        time_taken_min: z.number().int().min(0).max(10_000).nullable().optional(),
        solved: z.enum(SOLVE_STATUSES).nullable().optional(),
        reflection: markdown(),
        redo_on: date.nullable().optional().describe("When it is due again."),
      },
      annotations: WRITES,
    },
    async ({ problem_id, problem, ...fields }) => {
      if (!problem_id === !problem) return fail("Give either problem_id or problem.");
      // The foreign key ignores RLS: only the user's own Problem may get the Attempt.
      if (problem_id && !(await refsExist(ctx.supabase, [{ kind: "problem", id: problem_id }]))) {
        return fail("No Problem with that id.");
      }
      let existing = problem_id ?? null;
      if (!existing && problem?.leetcode_number) {
        const { data } = await ctx.supabase
          .from("problems")
          .select("id")
          .eq("leetcode_number", problem.leetcode_number)
          .maybeSingle();
        existing = data?.id ?? null;
      }
      const now = new Date().toISOString();
      const attempt: Attempt = {
        id: newId(),
        user_id: ctx.userId,
        problem_id: existing ?? newId(),
        attempted_on: fields.attempted_on ?? now.slice(0, 10),
        time_taken_min: fields.time_taken_min ?? null,
        solved: fields.solved ?? null,
        reflection: fields.reflection?.trim() ? fields.reflection : null,
        redo_on: fields.redo_on ?? null,
        review_on: null,
        created_at: now,
        updated_at: now,
        fts: null,
      } as Attempt;
      if (existing) {
        const error = await saveAttempt(ctx.supabase, attempt);
        if (error) return error.code === "23503" ? fail("No Problem with that id.") : dbFail(error);
        refresh();
        return ok({ attempt_id: attempt.id, problem_id: existing, new_problem: false });
      }
      const row = problem as NonNullable<typeof problem>;
      const newProblem = {
        id: attempt.problem_id,
        user_id: ctx.userId,
        name: row.name,
        leetcode_number: row.leetcode_number ?? null,
        url: row.url ?? null,
        topic_id: row.topic_id ?? null,
        difficulty: row.difficulty ?? null,
        catalog_position: null,
        created_at: now,
        updated_at: now,
      } as unknown as Problem;
      const error = await saveProblemWithAttempt(ctx.supabase, newProblem, attempt);
      if (error) return dbFail(error, "A Problem with that name already exists.");
      refresh();
      return ok({ attempt_id: attempt.id, problem_id: newProblem.id, new_problem: true });
    },
  );

  server.registerTool(
    "update_problem",
    {
      title: "Update a Problem",
      description: "Changes only the fields given.",
      inputSchema: {
        id,
        name: z.string().trim().min(1).max(200).optional(),
        leetcode_number: z.number().int().positive().nullable().optional(),
        url: webUrl.nullable().optional(),
        difficulty: z.enum(DIFFICULTIES).nullable().optional(),
        topic_id: id.nullable().optional(),
      },
      annotations: DESTRUCTIVE,
    },
    async ({ id: problemId, ...fields }) => {
      const row = patch(fields);
      if (!Object.keys(row).length) return fail("Nothing to change.");
      const { data, error } = await ctx.supabase
        .from("problems")
        .update(row)
        .eq("id", problemId)
        .select("id");
      if (error) return dbFail(error, "A Problem with that name or number already exists.");
      if (!data.length) return fail("No Problem with that id.");
      refresh();
      return ok({ id: problemId });
    },
  );

  server.registerTool(
    "update_attempt",
    {
      title: "Update an Attempt",
      description: "Changes only the fields given (reflection, outcome, minutes, dates).",
      inputSchema: {
        id,
        attempted_on: date.optional(),
        time_taken_min: z.number().int().min(0).max(10_000).nullable().optional(),
        solved: z.enum(SOLVE_STATUSES).nullable().optional(),
        reflection: markdown(),
        redo_on: date.nullable().optional(),
      },
      annotations: DESTRUCTIVE,
    },
    async ({ id: attemptId, ...fields }) => {
      const row = patch(fields);
      if (!Object.keys(row).length) return fail("Nothing to change.");
      const { data, error } = await ctx.supabase
        .from("attempts")
        .update(row)
        .eq("id", attemptId)
        .select("id");
      if (error) return dbFail(error);
      if (!data.length) return fail("No Attempt with that id.");
      refresh();
      return ok({ id: attemptId });
    },
  );

  for (const [kind, table, title] of [
    ["template", "templates", "Template"],
    ["pattern", "patterns", "Pattern"],
    ["problem", "problems", "Problem (with all its Attempts)"],
    ["attempt", "attempts", "Attempt"],
  ] as const) {
    server.registerTool(
      `delete_${kind}`,
      {
        title: `Delete a ${title.split(" ")[0]}`,
        description: `Deletes a ${title}${kind === "attempt" ? "" : " and its links"}. Cannot be undone.`,
        inputSchema: { id },
        annotations: DESTRUCTIVE,
      },
      async ({ id: rowId }) => {
        const { data, error } = await ctx.supabase
          .from(table)
          .delete()
          .eq("id", rowId)
          .select("id");
        if (error) return dbFail(error);
        if (!data.length) return fail(`No ${title.split(" ")[0]} with that id.`);
        refresh();
        return ok({ deleted: rowId });
      },
    );
  }

  server.registerTool(
    "link",
    {
      title: "Link two items",
      description:
        "Links two items of the log (Problem, Template, Pattern, Topic); links have no direction. Linking twice is harmless.",
      inputSchema: { from: entityRef, to: entityRef },
      annotations: { ...WRITES, idempotentHint: true },
    },
    async ({ from, to }) => {
      if (from.kind === to.kind && from.id === to.id) return fail("An item can't link to itself.");
      if (!(await refsExist(ctx.supabase, [from, to])))
        return fail("One of them is not in the log.");
      const { error } = await ctx.supabase.from("links").upsert(normalizeLink(from, to), {
        onConflict: "user_id,a_kind,a_id,b_kind,b_id",
        ignoreDuplicates: true,
      });
      if (error) return dbFail(error);
      refresh();
      return ok({ linked: [from, to] });
    },
  );

  server.registerTool(
    "unlink",
    {
      title: "Unlink two items",
      inputSchema: { from: entityRef, to: entityRef },
      annotations: { ...DESTRUCTIVE, idempotentHint: true },
    },
    async ({ from, to }) => {
      const pair = normalizeLink(from, to);
      const { error } = await ctx.supabase
        .from("links")
        .delete()
        .eq("a_kind", pair.a_kind)
        .eq("a_id", pair.a_id)
        .eq("b_kind", pair.b_kind)
        .eq("b_id", pair.b_id);
      if (error) return dbFail(error);
      refresh();
      return ok({ unlinked: [from, to] });
    },
  );
}
