"use client";

import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * An Annotation (GLOSSARY.md): a one-off offer card at the bottom right, over the page but
 * out of the way. It doesn't take focus. Close (×) is Maybe later.
 */
export function Annotation({
  icon: Icon,
  title,
  description,
  action,
  onLater,
  onNever,
  more,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  /** The primary action (a Button). */
  action: ReactNode;
  onLater: () => void;
  onNever: () => void;
  /** A quiet link to where the offer is laid out in full. */
  more: { href: string; label: string };
}) {
  return (
    <aside
      aria-label={title}
      className="fixed inset-x-4 bottom-4 z-40 animate-pop-in overflow-hidden rounded-card border border-gray-6 bg-gray-1 shadow-popover sm:inset-x-auto sm:right-4 sm:w-search"
    >
      <div className="flex gap-3 p-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-gray-6 bg-gray-2 text-gray-11">
          <Icon className="size-4" strokeWidth={1.5} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-semibold text-14 text-gray-12 tracking-tight">{title}</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onLater}
              className="-mt-1 -mr-2 flex size-6 items-center justify-center rounded-control text-gray-10 hover:bg-gray-4 hover:text-gray-12"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>
          <p className="text-13 text-gray-11">{description}</p>
          <div className="flex items-center gap-2 pt-2">
            {action}
            <Button size="sm" variant="ghost" onClick={onLater}>
              Maybe later
            </Button>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between border-gray-6 border-t bg-gray-2 px-4 py-2 text-12">
        <button type="button" onClick={onNever} className="text-gray-10 hover:text-gray-12">
          Don't show again
        </button>
        <Link href={more.href} className="text-gray-11 hover:text-gray-12">
          {more.label}
        </Link>
      </div>
    </aside>
  );
}
