import type { Metadata } from "next";
import { LibraryList } from "@/features/library/library-list";
import { loadLibraryOverview } from "@/features/library/queries";
import { loadTopics } from "@/features/tracker/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage() {
  const { supabase } = await requireUser();
  const [items, topics] = await Promise.all([loadLibraryOverview(supabase), loadTopics(supabase)]);
  return <LibraryList items={items} topics={topics} />;
}
