"use client";

import Link from "next/link";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DETAIL_LAYOUT_CLASS,
  DETAIL_SHEET_CLASS,
  DetailFooter,
  DetailSections,
  SECTION_LABEL,
} from "@/features/knowledge/detail-sheet";
import type { Topic } from "@/lib/types";
import type { LibraryDetail } from "./detail";
import { AdoptPanel, CloseButton, ItemBodyView, RecallDoor, RelatedProblems } from "./item-panels";
import type { Teaser } from "./queries";

const KIND = { template: "Template", pattern: "Pattern" } as const;

/**
 * A Library item in the detail sheet over the Library list, read-only: the same shell, order and
 * labels as the Template and Pattern editors. It opens at once with what the list knows (the
 * teaser); the rest arrives with `detail`.
 */
export function LibrarySheet({
  teaser,
  topic,
  detail,
  onClose,
}: {
  teaser: Teaser;
  topic: Topic | null;
  /** Null while it loads. */
  detail: LibraryDetail | null;
  onClose: () => void;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const noun = teaser.kind === "template" ? "templates" : "patterns";

  const head = (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <Chip>{KIND[teaser.kind]}</Chip>
        <Chip tint={topic?.hue ?? null}>{teaser.topic}</Chip>
      </div>
      <p className="text-14 text-gray-11">{teaser.summary}</p>
    </div>
  );

  const content = () => {
    if (!detail)
      return (
        <div className={DETAIL_LAYOUT_CLASS} aria-busy="true">
          <DetailSections>
            {head}
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-col-sm" />
                <Skeleton className="h-16 w-full" />
              </div>
            ))}
          </DetailSections>
          <DetailFooter end={<CloseButton onClose={onClose} />} />
        </div>
      );

    const { item, full, copy, related, recallText } = detail;
    const body = full ? (
      <>
        {recallText ? (
          <section aria-label="Your answer" className="flex flex-col gap-1">
            <span className={SECTION_LABEL}>Your answer</span>
            <p className="rounded-card bg-gray-3 px-3 py-2 text-14 text-gray-12 whitespace-pre-wrap">
              {recallText}
            </p>
          </section>
        ) : null}
        <ItemBodyView kind={item.kind} full={full} />
        <RelatedProblems label="Related problems" related={related} />
      </>
    ) : null;

    if (copy)
      return (
        <div className={DETAIL_LAYOUT_CLASS}>
          <DetailSections>
            {head}
            <p className="rounded-card border border-gray-6 px-4 py-3 text-14 text-gray-12">
              {copy.version < item.version
                ? `In your ${noun}. A newer version of this item exists; yours is unchanged.`
                : `In your ${noun}.`}
            </p>
            {body}
          </DetailSections>
          <DetailFooter
            end={
              <>
                <CloseButton onClose={onClose} />
                <Button asChild variant="primary">
                  <Link href={`/${noun}?${item.kind}=${copy.id}`} prefetch={false}>
                    Open yours
                  </Link>
                </Button>
              </>
            }
          />
        </div>
      );

    if (full)
      return (
        <AdoptPanel
          slug={item.slug}
          kind={item.kind}
          linkable={detail.linkable}
          left={detail.left}
          freeLabel={detail.freeLabel}
          onClose={onClose}
        >
          {head}
          {body}
        </AdoptPanel>
      );

    return (
      <RecallDoor slug={item.slug} onClose={onClose}>
        {head}
        <RelatedProblems label="Log an attempt" related={related} />
      </RecallDoor>
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        ref={contentRef}
        side="right"
        className={DETAIL_SHEET_CLASS}
        title={teaser.title}
        description={`${KIND[teaser.kind]} from the Library, read-only`}
        onOpenAutoFocus={(event) => {
          // Read first: no field is grabbed (and no on-screen keyboard opens).
          event.preventDefault();
          contentRef.current?.focus();
        }}
      >
        {content()}
      </DialogContent>
    </Dialog>
  );
}
