import type * as React from "react";
import { cn } from "@/lib/cn";
import { type Hue, hueClass } from "@/lib/hues";

type ChipProps = React.ComponentProps<"span"> & { hue?: Hue };

export function Chip({ hue = "gray", className, ...props }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5 max-w-full items-center truncate whitespace-nowrap rounded-chip px-2 font-medium text-12",
        hueClass[hue],
        className,
      )}
      {...props}
    />
  );
}
