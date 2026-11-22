import "server-only";
import { type LinkedEntity, loadLinksByOwner } from "@/features/links/queries";
import type { ServerClient } from "@/lib/supabase/server";
import type { CodeExample, Template } from "@/lib/types";

export type TemplateEntry = Template & { examples: CodeExample[]; links: LinkedEntity[] };

const TEMPLATE_COLUMNS =
  "id, name, slug, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls, library_item_id, why_note, touched_at, created_at, updated_at";

/** All templates with their examples and links: everything the page and its Editor show. */
export async function loadTemplates(supabase: ServerClient): Promise<TemplateEntry[]> {
  const [templates, examples, links] = await Promise.all([
    supabase.from("templates").select(TEMPLATE_COLUMNS).order("name"),
    supabase
      .from("code_examples")
      .select("id, template_id, title, language, code, position, created_at")
      .order("position"),
    loadLinksByOwner(supabase, "template"),
  ]);
  if (templates.error) throw templates.error;
  if (examples.error) throw examples.error;
  return (templates.data as Template[]).map((template) => ({
    ...template,
    examples: (examples.data as CodeExample[]).filter(
      (example) => example.template_id === template.id,
    ),
    links: links.get(template.id) ?? [],
  }));
}
