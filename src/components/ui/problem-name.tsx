import { cn } from "@/lib/cn";
import type { GutterDigits } from "@/lib/number-gutter";

/** The number column's width for a number of digits (tokens.css). */
const GUTTER: Record<GutterDigits, string> = {
  0: "",
  1: "w-num-1",
  2: "w-num-2",
  3: "w-num-3",
  4: "w-num-4",
};

/**
 * A problem's name with its LeetCode number in front, like LeetCode's own
 * "112. Path Sum". The number column has a fixed width so lists align: as wide as the widest
 * number in view where that is known (`gutterDigits`), else room for 4 digits.
 */
export function ProblemName({
  name,
  number,
  className,
  nameClassName,
  align = true,
  digits = 4,
}: {
  name: string;
  number: number | null | undefined;
  className?: string;
  nameClassName?: string;
  /** Reserve the number column even when there is no number (tables, lists). */
  align?: boolean;
  /** Digits the number column makes room for; 0 keeps none (a number still shows). */
  digits?: GutterDigits;
}) {
  return (
    <span className={cn("flex min-w-0 items-baseline gap-2", className)}>
      {number || (align && digits > 0) ? (
        <span
          className={cn(
            "shrink-0 text-right font-mono text-12 text-fg-subtle tabular-nums",
            align && GUTTER[digits],
          )}
        >
          {number ?? ""}
        </span>
      ) : null}
      <span data-name className={cn("truncate", nameClassName)}>
        {name}
      </span>
    </span>
  );
}
