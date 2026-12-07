import type * as React from "react";
import { cn } from "@/lib/cn";

/**
 * A placeholder block shown while a page's data streams in. The `data-skeleton`
 * marker lets tests and `scripts/perf-nav.mjs` tell "page shell" from "data shown".
 */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      data-skeleton=""
      className={cn("animate-skeleton rounded-control bg-element-hover", className)}
      {...props}
    />
  );
}
