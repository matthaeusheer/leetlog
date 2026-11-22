import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageColumn } from "@/components/shell/page-header";
import { EditableLinks } from "@/features/links/editable-links";
import { loadLinks } from "@/features/links/queries";
import { PatternDetail } from "@/features/patterns/pattern-detail";
import { loadPattern } from "@/features/patterns/queries";
import { requireUser } from "@/lib/supabase/server";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const { supabase } = await requireUser();
  const pattern = await loadPattern(supabase, id);
  return { title: pattern?.title ?? "Pattern" };
}

export default async function PatternPage({ params, searchParams }: Params) {
  const [{ id }, { edit }] = await Promise.all([params, searchParams]);
  const { supabase } = await requireUser();
  const pattern = await loadPattern(supabase, id);
  if (!pattern) notFound();
  const self = { kind: "pattern" as const, id: pattern.id };
  const links = await loadLinks(supabase, self);
  return (
    <PageColumn className="max-w-article">
      <PatternDetail
        key={pattern.updated_at}
        pattern={pattern}
        initialEditing={edit === "1"}
        linksPanel={<EditableLinks self={self} initial={links} />}
      />
    </PageColumn>
  );
}
