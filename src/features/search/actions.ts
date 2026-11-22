"use server";

import { requireUser } from "@/lib/supabase/server";

export type SearchKind = "problem" | "attempt" | "template" | "code" | "pattern";
export type SearchHit = {
  kind: SearchKind;
  id: string;
  parentId: string | null;
  title: string;
  snippet: string;
};

/** Full-text search across problems, reflections, templates, code and patterns. */
export async function searchAll(query: string): Promise<SearchHit[]> {
  if (!query.trim()) return [];
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("search", { q: query.slice(0, 200), max_results: 6 });
  if (error) throw new Error(error.message);
  return data.map((row) => ({
    kind: row.kind as SearchKind,
    id: row.id,
    parentId: row.parent_id,
    title: row.title,
    snippet: row.snippet ?? "",
  }));
}
