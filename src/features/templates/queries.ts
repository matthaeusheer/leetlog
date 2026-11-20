import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import type { CodeExample, Template } from "@/lib/types";

export type TemplateCardData = Template & {
  examples: CodeExample[];
  problems: { id: string; name: string; number: number | null }[];
};

const TEMPLATE_COLUMNS =
  "id, name, slug, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls, created_at, updated_at";

export async function loadTemplates(supabase: ServerClient) {
  const [templates, examples, links] = await Promise.all([
    supabase.from("templates").select(TEMPLATE_COLUMNS).order("name"),
    supabase.from("code_examples").select("template_id"),
    supabase
      .from("links")
      .select("a_kind, a_id, b_kind, b_id")
      .or("a_kind.eq.template,b_kind.eq.template"),
  ]);
  if (templates.error) throw templates.error;
  const exampleCounts = new Map<string, number>();
  for (const row of examples.data ?? []) {
    exampleCounts.set(row.template_id, (exampleCounts.get(row.template_id) ?? 0) + 1);
  }
  const problemCounts = new Map<string, number>();
  for (const link of links.data ?? []) {
    const [template, other] =
      link.a_kind === "template" ? [link.a_id, link.b_kind] : [link.b_id, link.a_kind];
    if (other === "problem") problemCounts.set(template, (problemCounts.get(template) ?? 0) + 1);
  }
  return (templates.data as Template[]).map((template) => ({
    ...template,
    exampleCount: exampleCounts.get(template.id) ?? 0,
    problemCount: problemCounts.get(template.id) ?? 0,
  }));
}

export async function loadTemplate(supabase: ServerClient, slugOrId: string) {
  const isUuid = /^[0-9a-f-]{36}$/.test(slugOrId);
  const { data: template, error } = await supabase
    .from("templates")
    .select(TEMPLATE_COLUMNS)
    .eq(isUuid ? "id" : "slug", slugOrId)
    .maybeSingle();
  if (error) throw error;
  if (!template) return null;
  const { data: examples, error: examplesError } = await supabase
    .from("code_examples")
    .select("id, template_id, title, language, code, position, created_at")
    .eq("template_id", template.id)
    .order("position");
  if (examplesError) throw examplesError;
  return { template: template as Template, examples: examples as CodeExample[] };
}

/** Everything a template card shows on the list page, in three queries. */
export async function loadTemplateCards(supabase: ServerClient): Promise<TemplateCardData[]> {
  const [templates, examples, links] = await Promise.all([
    supabase.from("templates").select(TEMPLATE_COLUMNS).order("name"),
    supabase
      .from("code_examples")
      .select("id, template_id, title, language, code, position, created_at")
      .order("position"),
    supabase
      .from("links")
      .select("a_kind, a_id, b_kind, b_id")
      .or("and(a_kind.eq.problem,b_kind.eq.template),and(a_kind.eq.template,b_kind.eq.problem)"),
  ]);
  if (templates.error) throw templates.error;
  if (examples.error) throw examples.error;
  const pairs = (links.data ?? []).map((link) =>
    link.a_kind === "template"
      ? { template: link.a_id, problem: link.b_id }
      : { template: link.b_id, problem: link.a_id },
  );
  const problemIds = [...new Set(pairs.map((pair) => pair.problem))];
  const { data: problems } = problemIds.length
    ? await supabase.from("problems").select("id, name, leetcode_number").in("id", problemIds)
    : { data: [] };
  const problemById = new Map((problems ?? []).map((problem) => [problem.id, problem]));

  return (templates.data as Template[]).map((template) => ({
    ...template,
    examples: (examples.data as CodeExample[]).filter(
      (example) => example.template_id === template.id,
    ),
    problems: pairs
      .filter((pair) => pair.template === template.id)
      .flatMap((pair) => {
        const problem = problemById.get(pair.problem);
        return problem
          ? [{ id: problem.id, name: problem.name, number: problem.leetcode_number }]
          : [];
      })
      .sort((a, b) => (a.number ?? 1e9) - (b.number ?? 1e9)),
  }));
}
