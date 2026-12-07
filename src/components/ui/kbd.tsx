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
        "inline-flex h-4 min-w-4 items-center justify-center rounded-chip border border-line bg-surface px-1 font-mono text-12 text-fg-muted leading-none",
        onTooltip &&
          "h-5 min-w-5 border-gray-11 bg-inverse text-fg-inverse dark:border-line-strong dark:bg-element-hover dark:text-fg",
        className,
      )}
      {...props}
    />
  );
}
