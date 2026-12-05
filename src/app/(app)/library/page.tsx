import type { Metadata } from "next";
import { cookies } from "next/headers";
import { loadLibraryDetail } from "@/features/library/detail";
import { LibraryList } from "@/features/library/library-list";
import { loadLibraryOverview } from "@/features/library/queries";
import { loadTopics } from "@/features/tracker/queries";
import { sectionCollapseCookieName } from "@/lib/section-collapse";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Library" };

/** The list, and the item named by `?item=<slug>` open in a sheet over it. */
export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  const { item: slug } = await searchParams;
  const { supabase } = await requireUser();
  const sections = (await cookies()).get(sectionCollapseCookieName("library"))?.value;
  const [items, topics, detail] = await Promise.all([
    loadLibraryOverview(supabase),
    loadTopics(supabase),
    slug ? loadLibraryDetail(supabase, slug) : null,
  ]);
  return <LibraryList items={items} topics={topics} detail={detail} initialSections={sections} />;
}
