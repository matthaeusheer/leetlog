"use client";

import { lazy, Suspense } from "react";
import { cn } from "@/lib/cn";

const Markdown = lazy(() => import("./markdown").then((module) => ({ default: module.Markdown })));

/**
 * `Markdown` loaded on first use, for screens where it only shows after a click (the tracker's
 * reflection preview and problem sheet): the Markdown parser and highlighter are about 45 kB
 * gzipped. Until the chunk arrives the raw text shows in the same box.
 */
export function LazyMarkdown({ children, className }: { children: string; className?: string }) {
  return (
    <Suspense
      fallback={
        <div className={cn("markdown whitespace-pre-wrap text-14 text-gray-12", className)}>
          {children}
        </div>
      }
    >
      <Markdown className={className}>{children}</Markdown>
    </Suspense>
  );
}
