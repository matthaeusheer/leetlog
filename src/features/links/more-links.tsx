"use client";

import { type ReactNode, useState } from "react";
import { cn } from "@/lib/cn";
import type { LinkGroup } from "./group";

/**
 * A group of links: the first few, then "+N". Expanded, the whole group scrolls inside a box of
 * fixed height, with "Show less" below it, so hundreds of links never stretch the page.
 */
export function LinkGroupList({
  group,
  className,
  trailing,
  touch = false,
  children,
}: {
  group: LinkGroup;
  className?: string;
  /** A last list item, after "+N" (a row's picker). */
  trailing?: ReactNode;
  /** "+N" and "Show less" as 44px tap targets (a phone form). */
  touch?: boolean;
  children: (links: LinkGroup["all"]) => ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const { all, shown, more, label } = group;
  const toggle = (
    <button
      type="button"
      aria-expanded={expanded}
      aria-label={expanded ? `Show less, ${label}` : `+${more} more, ${label}`}
      onClick={() => setExpanded((value) => !value)}
      className={cn(
        "rounded-chip text-gray-11 tabular-nums hover:text-gray-12 hover:underline",
        touch ? "min-h-tap px-2 text-14" : "text-13",
      )}
    >
      {expanded ? "Show less" : `+${more}`}
    </button>
  );
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      {/* Expanded it scrolls, so it takes the focus to be scrolled by keyboard. */}
      <ul
        aria-label={label}
        tabIndex={expanded ? 0 : undefined}
        // Capped at the row, so a long chip truncates instead of running off the sheet.
        className={cn("max-w-full", className, expanded && "max-h-popover overflow-y-auto")}
      >
        {children(expanded ? all : shown)}
        {more && !expanded ? <li className="flex items-center">{toggle}</li> : null}
        {trailing}
      </ul>
      {more && expanded ? toggle : null}
    </div>
  );
}
