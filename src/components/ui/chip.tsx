import type * as React from "react";
import { cn } from "@/lib/cn";
import { type Tint, tintStyle } from "@/lib/tints";

export type ChipAppearance = "chip" | "text" | "dot";

type ChipProps = React.ComponentProps<"span"> & {
  tint?: Tint;
  /** `chip`: tinted pill (topics) · `text`: colored text (difficulty) · `dot`: dot + text (status). */
  appearance?: ChipAppearance;
};

export function Chip({
  tint = null,
  appearance = "chip",
  className,
  style,
  children,
  ...props
}: ChipProps) {
  return (
    <span
      style={{ ...tintStyle(tint), ...style }}
      className={cn(
        "inline-flex h-5 max-w-full items-center gap-1 truncate whitespace-nowrap text-12",
        appearance === "chip" && "tint-chip rounded-chip px-2 font-medium",
        appearance === "text" && "tint-text font-medium",
        appearance === "dot" && "text-gray-12",
        className,
      )}
      {...props}
    >
      {appearance === "dot" ? (
        <span className="tint-solid size-2 shrink-0 rounded-full" aria-hidden="true" />
      ) : null}
      <span className="truncate">{children}</span>
    </span>
  );
}
