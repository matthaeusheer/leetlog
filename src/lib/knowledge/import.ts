import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { friendlyDbError } from "@/lib/limits";
import { normalizeLink } from "@/lib/links";
import type { EntityKind } from "@/lib/types";
import { catalogProblem } from "./neetcode150";
import type { ParsedPattern } from "./parse-patterns";
import type { ParsedTemplate, ProblemRef } from "./parse-templates";

/**
 * Writes parsed templates/patterns (Appendix A/B format) to the database.
 * Shared by the in-app "Paste Markdown" import (RLS client, `userId` omitted)
 * and `pnpm seed:knowledge` (secret-key client, `userId` given).
 * Re-running is idempotent: rows upsert by name/title and links are deduped.
 */

type Client = SupabaseClient<Database>;

const TOPIC_ALIASES: Record<string, string> = {
  dp: "1-D DP",
  math: "Math & Geometry",
  heap: "Heap / Prio Queue",
  "priority queue": "Heap / Prio Queue",
  tree: "Trees",
  graph: "Graphs",
};

export type ImportSummary = {
  templates: number;
  patterns: number;
  codeExamples: number;
  problemsCreated: number;
  topicsCreated: number;
  links: number;
};

function owner(userId?: string) {
  return userId ? { user_id: userId } : {};
}

function unwrap<T>(result: {
  data: T;
  error: { message: string; code?: string } | null;
}): NonNullable<T> {
  if (result.error) throw new Error(friendlyDbError(result.error));
  return result.data as NonNullable<T>;
}

class Importer {
  summary: ImportSummary = {
    templates: 0,
    patterns: 0,
    codeExamples: 0,
    problemsCreated: 0,
    topicsCreated: 0,
    links: 0,
  };
  private topics = new Map<string, string>();
  private problemsByNumber = new Map<number, string>();
  private problemsByName = new Map<string, string>();
  private templates = new Map<string, string>();
  private links: ReturnType<typeof normalizeLink>[] = [];

  constructor(
    private supabase: Client,
    private userId?: string,
  ) {}

  private scope<T extends { eq: (column: string, value: string) => T }>(query: T): T {
    return this.userId ? query.eq("user_id", this.userId) : query;
  }

  async load() {
    const [topics, problems, templates] = await Promise.all([
      this.scope(this.supabase.from("topics").select("id, name, position")),
      this.scope(this.supabase.from("problems").select("id, name, leetcode_number")),
      this.scope(this.supabase.from("templates").select("id, name")),
    ]);
    for (const topic of unwrap(topics)) this.topics.set(topic.name.toLowerCase(), topic.id);
    for (const problem of unwrap(problems)) {
      this.problemsByName.set(problem.name.toLowerCase(), problem.id);
      if (problem.leetcode_number) this.problemsByNumber.set(problem.leetcode_number, problem.id);
    }
    for (const template of unwrap(templates))
      this.templates.set(template.name.toLowerCase(), template.id);
  }

  async topicId(rawName: string): Promise<string> {
    const name = TOPIC_ALIASES[rawName.trim().toLowerCase()] ?? rawName.trim();
    const existing = this.topics.get(name.toLowerCase());
    if (existing) return existing;
    const created = unwrap(
      await this.supabase
        .from("topics")
        .insert({ ...owner(this.userId), name, hue: null, position: 100 + this.topics.size })
        .select("id")
        .single(),
    );
    this.topics.set(name.toLowerCase(), created.id);
    this.summary.topicsCreated++;
    return created.id;
  }

  async problemId(ref: ProblemRef): Promise<string | null> {
    if (ref.number) {
      const existing = this.problemsByNumber.get(ref.number);
      if (existing) return existing;
    }
    const catalog = ref.number ? catalogProblem(ref.number) : undefined;
    const name = catalog?.name ?? ref.name ?? (ref.number ? `LeetCode ${ref.number}` : null);
    if (!name) return null;
    const byName = this.problemsByName.get(name.toLowerCase());
    if (byName) return byName;
    const created = unwrap(
      await this.supabase
        .from("problems")
        .insert({
          ...owner(this.userId),
          name,
          leetcode_number: ref.number,
          difficulty: catalog?.difficulty ?? null,
          topic_id: catalog ? await this.topicId(catalog.topic) : null,
        })
        .select("id")
        .single(),
    );
    this.problemsByName.set(name.toLowerCase(), created.id);
    if (ref.number) this.problemsByNumber.set(ref.number, created.id);
    this.summary.problemsCreated++;
    return created.id;
  }

  /** "Tree DFS" resolves to "Tree DFS (recursive)" by unique prefix. */
  templateId(name: string): string | null {
    const needle = name.trim().toLowerCase();
    const exact = this.templates.get(needle);
    if (exact) return exact;
    const prefixed = [...this.templates.entries()].filter(([key]) => key.startsWith(needle));
    return prefixed.length === 1 ? prefixed[0][1] : null;
  }

  link(aKind: EntityKind, aId: string, bKind: EntityKind, bId: string) {
    this.links.push(normalizeLink({ kind: aKind, id: aId }, { kind: bKind, id: bId }));
  }

  async importTemplate(template: ParsedTemplate) {
    const row = unwrap(
      await this.supabase
        .from("templates")
        .upsert(
          {
            ...owner(this.userId),
            name: template.name,
            topic_id: template.topic ? await this.topicId(template.topic) : null,
            signals: template.signals,
            data_structures: template.dataStructures,
            time_complexity: template.timeComplexity,
            space_complexity: template.spaceComplexity,
            variations: template.variations,
            pitfalls: template.pitfalls,
          },
          { onConflict: "user_id,name" },
        )
        .select("id")
        .single(),
    );
    this.templates.set(template.name.toLowerCase(), row.id);
    this.summary.templates++;

    unwrap(
      await this.supabase.from("code_examples").delete().eq("template_id", row.id).select("id"),
    );
    if (template.examples.length) {
      unwrap(
        await this.supabase
          .from("code_examples")
          .insert(
            template.examples.map((example, position) => ({
              ...owner(this.userId),
              template_id: row.id,
              title: example.title,
              language: example.language,
              code: example.code,
              position,
            })),
          )
          .select("id"),
      );
      this.summary.codeExamples += template.examples.length;
    }

    for (const ref of template.problems) {
      const problemId = await this.problemId(ref);
      if (problemId) this.link("template", row.id, "problem", problemId);
    }
    return row.id;
  }

  async importPattern(pattern: ParsedPattern) {
    const row = unwrap(
      await this.supabase
        .from("patterns")
        .upsert(
          {
            ...owner(this.userId),
            title: pattern.title,
            section: pattern.section,
            rule: pattern.rule,
            why: pattern.why,
            example: pattern.example,
            trap: pattern.trap,
          },
          { onConflict: "user_id,title" },
        )
        .select("id")
        .single(),
    );
    this.summary.patterns++;
    for (const topic of pattern.topics) {
      this.link("pattern", row.id, "topic", await this.topicId(topic));
    }
    for (const name of pattern.templateNames) {
      const templateId = this.templateId(name);
      if (templateId) this.link("pattern", row.id, "template", templateId);
    }
    for (const number of pattern.problemNumbers) {
      const problemId = await this.problemId({ name: null, number });
      if (problemId) this.link("pattern", row.id, "problem", problemId);
    }
    return row.id;
  }

  async flushLinks() {
    if (!this.links.length) return;
    unwrap(
      await this.supabase
        .from("links")
        .upsert(
          this.links.map((link) => ({ ...owner(this.userId), ...link })),
          { onConflict: "user_id,a_kind,a_id,b_kind,b_id", ignoreDuplicates: true },
        )
        .select("id"),
    );
    this.summary.links += this.links.length;
    this.links = [];
  }
}

export async function importKnowledge(
  supabase: Client,
  input: { templates?: ParsedTemplate[]; patterns?: ParsedPattern[] },
  userId?: string,
): Promise<ImportSummary & { templateIds: string[]; patternIds: string[] }> {
  const importer = new Importer(supabase, userId);
  await importer.load();
  const templateIds: string[] = [];
  const patternIds: string[] = [];
  // Templates first, so patterns can link to them by name.
  for (const template of input.templates ?? [])
    templateIds.push(await importer.importTemplate(template));
  for (const pattern of input.patterns ?? [])
    patternIds.push(await importer.importPattern(pattern));
  await importer.flushLinks();
  return { ...importer.summary, templateIds, patternIds };
}
