"use client";

import type { ComponentProps, ReactNode } from "react";
import { Markdown } from "@/components/ui/markdown";
import { cn } from "@/lib/cn";

/**
 * The one shell of every item detail (a template, a pattern, a Library item): a right-hand sheet
 * of `max-w-article`, full-screen on phones, with the sections in one padded column and the
 * actions in a bar pinned to the bottom. The sheet itself is `DialogContent side="right"` with
 * `DETAIL_SHEET_CLASS`; its child is a `DETAIL_LAYOUT_CLASS` element
 * holding `DetailSections` and `DetailFooter`.
 */
export const DETAIL_SHEET_CLASS = "max-w-article";

/** The sheet's content: the sections, then the footer bar (a form in the Editor). */
export const DETAIL_LAYOUT_CLASS = "flex min-h-full flex-col";

/** The column of sections. A fieldset, so the Editor can disable all of it while saving. */
export function DetailSections({ className, ...props }: ComponentProps<"fieldset">) {
  return (
    <fieldset className={cn("flex min-w-0 flex-1 flex-col gap-6 p-4", className)} {...props} />
  );
}

/** The actions: anything on the left, then Close/Cancel and the primary action on the right. */
export function DetailFooter({
  children,
  end,
  note,
}: {
  children?: ReactNode;
  /** Right-aligned: the dismiss button, then the primary action. */
  end: ReactNode;
  /** A full-width line under the buttons (an error). */
  note?: ReactNode;
}) {
  return (
    <footer className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-gray-6 border-t bg-gray-1 px-4 py-3">
      {children}
      <div className="ml-auto flex items-center gap-2">{end}</div>
      {note}
    </footer>
  );
}

/** A section's label: the small medium gray line used on the cards and above every field. */
export const SECTION_LABEL = "font-medium text-12 text-gray-11";

/** A read-only section: its label, then its Markdown, as on a card. Nothing when empty. */
export function DetailField({ label, body }: { label: string; body: string | null | undefined }) {
  if (!body) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={SECTION_LABEL}>{label}</span>
      <Markdown className="text-13">{body}</Markdown>
    </div>
  );
}
