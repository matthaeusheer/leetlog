import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import {
  AdoptPanel,
  ItemBodyView,
  RecallDoor,
  RelatedProblems,
} from "@/features/library/item-panels";
import { loadLibraryItem } from "@/features/library/queries";
import { formatDateCompact } from "@/lib/dates";
import { adoptionsLeft } from "@/lib/library/unlock";
import { requireUser } from "@/lib/supabase/server";
import { viewerDay, viewerToday } from "@/lib/timezone";

export const metadata: Metadata = { title: "Library" };

const KIND = { template: "Template", pattern: "Pattern" } as const;

export default async function LibraryItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase } = await requireUser();
  const page = await loadLibraryItem(supabase, slug);
  if (!page) notFound();
  const { item, full, copy, related, recallText } = page;
  const noun = item.kind === "template" ? "templates" : "patterns";
  const { left, freeAt } = adoptionsLeft(page.adoptedAt, new Date());
  const freeLabel = freeAt ? formatDateCompact(await viewerDay(freeAt), await viewerToday()) : null;
  const linkable = related
    .filter((problem) => problem.problemId && problem.attempts > 0)
    .map((problem) => ({ id: problem.problemId as string, name: problem.title }));

  return (
    <PageColumn className="max-w-article">
      <PageHeader
        title={item.title}
        actions={
          <Button asChild variant="ghost">
            <Link href="/library" prefetch={false}>
              <ArrowLeft strokeWidth={1.5} />
              Library
            </Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Chip>{KIND[item.kind]}</Chip>
            <Chip>{item.topic}</Chip>
          </div>
          <p className="text-14 text-gray-11">{item.summary}</p>
        </div>

        {copy ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-gray-6 px-4 py-3 text-14 text-gray-12">
            <span>
              In your {noun}
              {copy.version < item.version
                ? `. A newer version of this item exists; yours is unchanged.`
                : "."}
            </span>
            <Link
              href={`/${noun}?${item.kind}=${copy.id}`}
              className="font-medium underline underline-offset-2"
            >
              Open it
            </Link>
          </p>
        ) : null}

        {full ? (
          <>
            {recallText ? (
              <section aria-label="Your answer" className="flex flex-col gap-1">
                <span className="font-medium text-12 text-gray-11">Your answer</span>
                <p className="rounded-card bg-gray-3 px-3 py-2 text-14 text-gray-12 whitespace-pre-wrap">
                  {recallText}
                </p>
              </section>
            ) : null}
            <ItemBodyView kind={item.kind} full={full} />
            {copy ? null : (
              <AdoptPanel
                slug={item.slug}
                kind={item.kind}
                linkable={linkable}
                left={left}
                freeLabel={freeLabel}
              />
            )}
          </>
        ) : (
          <div className="flex flex-col gap-6">
            <section aria-label="Log an attempt" className="flex flex-col gap-2">
              <h2 className="font-semibold text-16 tracking-tight">Log an attempt</h2>
              <RelatedProblems related={related} />
            </section>
            <p className="text-13 text-gray-11">or</p>
            <section aria-label="Recall it" className="flex flex-col gap-2">
              <h2 className="font-semibold text-16 tracking-tight">Recall it</h2>
              <RecallDoor slug={item.slug} />
            </section>
          </div>
        )}

        {full ? (
          <section aria-label="Related problems" className="flex flex-col gap-1">
            <h2 className="font-semibold text-16 tracking-tight">Related problems</h2>
            <RelatedProblems related={related} />
          </section>
        ) : null}
      </div>
    </PageColumn>
  );
}
