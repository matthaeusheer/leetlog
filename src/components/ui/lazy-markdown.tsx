"use client";

import { lazy, Suspense } from "react";
import { cn } from "@/lib/cn";

type Props = { children: string; className?: string };

function PlainText({ children, className }: Props) {
  return (
    <div className={cn("markdown whitespace-pre-wrap text-14 text-gray-12", className)}>
      {children}
    </div>
  );
}

// If the chunk cannot load (offline, or a deploy removed it from a tab left open) the text still
// shows; resolving instead of rejecting also keeps React from caching the failure.
const Markdown = lazy(() =>
  import("./markdown").then(
    (module) => ({ default: module.Markdown }),
    () => ({ default: PlainText }),
  ),
);

/**
 * `Markdown` loaded on first use, for screens where it only shows after a click (the tracker's
 * reflection preview and problem sheet): the Markdown parser and highlighter are about 45 kB
 * gzipped. Until the chunk arrives the raw text shows in the same box.
 */
export function LazyMarkdown({ children, className }: Props) {
  return (
    <Suspense fallback={<PlainText className={className}>{children}</PlainText>}>
      <Markdown className={className}>{children}</Markdown>
    </Suspense>
  );
}
