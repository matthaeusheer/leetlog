import { cn } from "@/lib/cn";

/**
 * A problem's name with its LeetCode number in front, like LeetCode's own
 * "112. Path Sum". The number column has a fixed width so lists align.
 */
export function ProblemName({
  name,
  number,
  className,
  nameClassName,
  align = true,
}: {
  name: string;
  number: number | null | undefined;
  className?: string;
  nameClassName?: string;
  /** Reserve the number column even when there is no number (tables, lists). */
  align?: boolean;
}) {
  return (
    <span className={cn("flex min-w-0 items-baseline gap-2", className)}>
      {number || align ? (
        <span
          className={cn(
            "shrink-0 text-right font-mono text-12 text-gray-10 tabular-nums",
            align && "w-8",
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
