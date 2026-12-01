import type * as React from "react";
import { cn } from "@/lib/cn";

export function Kbd({
  className,
  onTooltip,
  ...props
}: React.ComponentProps<"kbd"> & {
  /** On the dark tooltip pill (`TOOLTIP_SURFACE`): a subtle chip, a little taller. */
  onTooltip?: boolean;
}) {
  return (
    <kbd
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-chip border border-gray-6 bg-gray-2 px-1 font-mono text-12 text-gray-11 leading-none",
        onTooltip &&
          "h-5 min-w-5 border-gray-11 bg-gray-12 text-gray-1 dark:border-gray-7 dark:bg-gray-4 dark:text-gray-12",
        className,
      )}
      {...props}
    />
  );
}
