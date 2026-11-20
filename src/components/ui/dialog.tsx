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
  ...props
}: React.ComponentProps<typeof D.Content> & {
  title: string;
  description?: string;
  /** "right" renders as a full-height sheet. */
  side?: "right";
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 animate-fade-in bg-gray-12/20 dark:bg-gray-1/60" />
      <D.Content
        className={cn(
          "fixed z-50 flex animate-pop-in flex-col bg-gray-1 text-gray-12 shadow-popover outline-none",
          side === "right"
            ? "inset-y-0 right-0 w-full max-w-sheet border-gray-6 border-l"
            : "top-16 left-1/2 max-h-4/5 w-full max-w-dialog -translate-x-1/2 rounded-card",
          className,
        )}
        {...props}
      >
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-gray-6 border-b px-4">
          <D.Title className="truncate font-medium text-14">{title}</D.Title>
          <D.Close className="inline-flex size-6 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12">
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
