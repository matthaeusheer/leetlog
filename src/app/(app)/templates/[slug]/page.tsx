import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageColumn } from "@/components/shell/page-header";
import { EditableLinks } from "@/features/links/editable-links";
import { loadLinks } from "@/features/links/queries";
import { loadTemplate } from "@/features/templates/queries";
import { TemplateDetail } from "@/features/templates/template-detail";
import { loadTopics } from "@/features/tracker/queries";
import { createClient, requireUser } from "@/lib/supabase/server";

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ edit?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("templates").select("name").eq("slug", slug).maybeSingle();
  return { title: data?.name ?? "Template" };
}

export default async function TemplatePage({ params, searchParams }: Params) {
  const [{ slug }, { edit }] = await Promise.all([params, searchParams]);
  const { supabase } = await requireUser();
  const [loaded, topics] = await Promise.all([loadTemplate(supabase, slug), loadTopics(supabase)]);
  if (!loaded) notFound();
  const self = { kind: "template" as const, id: loaded.template.id };
  const links = await loadLinks(supabase, self);

  return (
    <PageColumn className="max-w-article">
      <TemplateDetail
        key={loaded.template.updated_at}
        template={loaded.template}
        examples={loaded.examples}
        topics={topics}
        initialEditing={edit === "1"}
        problemNames={links
          .filter((link) => link.kind === "problem")
          .map((link) => ({ name: link.title, number: link.number ?? null }))}
        linksPanel={<EditableLinks self={self} initial={links} title="Problems & links" />}
      />
    </PageColumn>
  );
}
