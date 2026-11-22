import "server-only";
import type { ServerClient } from "@/lib/supabase/server";

/** Shown when a save is refused because the item changed after the Editor opened. */
export const CHANGED_ELSEWHERE =
  "Changed elsewhere since you opened it. Your text is still here; save again to replace that version with yours.";

/**
 * Why an update guarded by `updated_at` matched nothing: the item is gone, or it was saved
 * elsewhere in between (the second save then replaces it, knowingly).
 */
export async function whyNotUpdated(
  supabase: ServerClient,
  table: "templates" | "patterns",
  id: string,
  gone: string,
): Promise<string> {
  const { count } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("id", id);
  return count ? CHANGED_ELSEWHERE : gone;
}
