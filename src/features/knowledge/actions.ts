"use server";

import { revalidatePath } from "next/cache";
import { importKnowledge } from "@/lib/knowledge/import";
import { parsePatterns } from "@/lib/knowledge/parse-patterns";
import { parseTemplates } from "@/lib/knowledge/parse-templates";
import { MAX_IMPORT_CHARS } from "@/lib/limits";
import { requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

export type ImportResult = {
  templates: number;
  patterns: number;
  codeExamples: number;
  links: number;
  firstSlug: string | null;
  firstPatternId: string | null;
};

/** "Paste Markdown" import for templates (Appendix A) or patterns (Appendix B). */
export async function importMarkdown(
  kind: "templates" | "patterns",
  markdown: string,
): Promise<ActionResult<ImportResult>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  if (markdown.length > MAX_IMPORT_CHARS) {
    return { ok: false, error: "That import is too large. Split it into smaller pieces." };
  }
  const templates = kind === "templates" ? parseTemplates(markdown) : [];
  const patterns = kind === "patterns" ? parsePatterns(markdown) : [];
  if (!templates.length && !patterns.length) {
    return {
      ok: false,
      error:
        kind === "templates"
          ? "No templates found. Start with `# Name` followed by `## Signals`, `## Template`, …"
          : "No patterns found. Start with `### Title` followed by `- **Rule:** …`",
    };
  }
  try {
    const summary = await importKnowledge(supabase, { templates, patterns });
    let firstSlug: string | null = null;
    if (summary.templateIds[0]) {
      const { data } = await supabase
        .from("templates")
        .select("slug")
        .eq("id", summary.templateIds[0])
        .single();
      firstSlug = data?.slug ?? null;
    }
    revalidatePath("/templates");
    revalidatePath("/patterns");
    return {
      ok: true,
      data: {
        templates: summary.templates,
        patterns: summary.patterns,
        codeExamples: summary.codeExamples,
        links: summary.links,
        firstSlug,
        firstPatternId: summary.patternIds[0] ?? null,
      },
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Import failed" };
  }
}
