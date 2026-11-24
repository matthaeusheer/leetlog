import "server-only";
import { formatDateCompact } from "@/lib/dates";
import { adoptionsLeft } from "@/lib/library/unlock";
import type { ServerClient } from "@/lib/supabase/server";
import { viewerDay, viewerToday } from "@/lib/timezone";
import { type LibraryItemPage, loadLibraryItem } from "./queries";

/** What the Library sheet shows of one item, with the weekly pace worked out for the viewer. */
export type LibraryDetail = Omit<LibraryItemPage, "adoptedAt"> & {
  /** Adoptions left this week. */
  left: number;
  /** When the next adoption frees up (a date in the viewer's time zone), if none is left. */
  freeLabel: string | null;
  /** The user's Problems related to the item, with an Attempt: pre-selected for linking. */
  linkable: { id: string; name: string }[];
};

export async function loadLibraryDetail(
  supabase: ServerClient,
  slug: string,
): Promise<LibraryDetail | null> {
  const page = await loadLibraryItem(supabase, slug);
  if (!page) return null;
  const { adoptedAt, ...rest } = page;
  const { left, freeAt } = adoptionsLeft(adoptedAt, new Date());
  const freeLabel = freeAt ? formatDateCompact(await viewerDay(freeAt), await viewerToday()) : null;
  const linkable = page.related
    .filter((problem) => problem.problemId && problem.attempts > 0)
    .map((problem) => ({ id: problem.problemId as string, name: problem.title }));
  return { ...rest, left, freeLabel, linkable };
}
