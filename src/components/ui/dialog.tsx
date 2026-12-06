"use client";

import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/cn";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  className,
  title,
  description,
  children,
  side,
  heading,
  leading,
  headerActions,
  wide = false,
  ...props
}: React.ComponentProps<typeof D.Content> & {
  title: string;
  description?: string;
  /** "right" and "left" render as a full-height sheet on that edge. */
  side?: "right" | "left";
  /** Shown in place of `title` in the header bar; `title` still names the dialog. */
  heading?: React.ReactNode;
  /** Before the title in the header bar (a Back button). */
  leading?: React.ReactNode;
  /** Beside the title, before the close button. */
  headerActions?: React.ReactNode;
  /** A right sheet as wide as `sheet-wide`, growing from `sheet` (the Attempt view). */
  wide?: boolean;
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 animate-fade-in bg-gray-12/20 dark:bg-gray-1/60" />
      <D.Content
        className={cn(
          "fixed z-50 flex flex-col bg-gray-1 text-gray-12 shadow-popover outline-none",
          side === "right"
            ? cn(
                "inset-y-0 right-0 w-full animate-pop-in border-gray-6 border-l pt-safe pr-safe pb-safe transition-sheet-width",
                wide ? "max-w-sheet-wide" : "max-w-sheet",
              )
            : side === "left"
              ? "inset-y-0 left-0 w-drawer max-w-full animate-slide-in-left border-gray-6 border-r pt-safe pb-safe pl-safe"
              : // Centred both ways, a 16px gutter on phones, never edge to edge.
                "inset-x-4 top-1/2 mx-auto max-h-4/5 max-w-dialog -translate-y-1/2 animate-pop-in rounded-card",
          className,
        )}
        {...props}
      >
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-gray-6 border-b px-4">
          {leading}
          <D.Title className="truncate font-medium text-14">{heading ?? title}</D.Title>
          {headerActions ? (
            <div className="ml-auto flex shrink-0 items-center gap-2">{headerActions}</div>
          ) : null}
          {/* A 44px target on phones, its icon where the desktop one sits. */}
          <D.Close className="-mr-3 inline-flex size-tap shrink-0 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12 sm:mr-0 sm:size-6">
            <X className="size-4" strokeWidth={1.5} />
            <span className="sr-only">Close</span>
          </D.Close>
        </div>
        {description ? (
          <D.Description className="sr-only">{description}</D.Description>
        ) : (
          <D.Description className="sr-only">{title}</D.Description>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </D.Content>
    </D.Portal>
  );
}
