import { DEFAULT_LANGUAGE } from "@/lib/code-languages";
import { newId } from "@/lib/id";

export type ExampleInput = { id?: string; title: string; language: string; code: string };

/** Every example of a save with its id: kept for existing ones, new for new ones. */
export function exampleRows(templateId: string, examples: ExampleInput[], makeId = newId) {
  // One shape for every row: PostgREST sends a column missing from some rows as null, and a null
  // id is refused, so new examples get their id here instead of from the database.
  return examples.map((example, position) => ({
    id: example.id ?? makeId(),
    template_id: templateId,
    title: example.title.trim() || `Example ${position + 1}`,
    language: example.language || DEFAULT_LANGUAGE,
    code: example.code,
    position,
  }));
}
