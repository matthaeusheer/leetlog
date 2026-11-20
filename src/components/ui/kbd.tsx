import type * as React from "react";
import { cn } from "@/lib/cn";

export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-chip border border-gray-6 bg-gray-2 px-1 font-mono text-12 text-gray-11 leading-none",
        className,
      )}
      {...props}
    />
  );
}
