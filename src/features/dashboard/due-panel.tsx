import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { ProblemName } from "@/components/ui/problem-name";
import { cn } from "@/lib/cn";
import { formatDate, formatDateCompact } from "@/lib/dates";
import { difficultyTint } from "@/lib/enums";
import type { DueItem } from "./queries";

/**
 * Every Problem's redo date, due and upcoming, oldest first. Rows as in Recent;
 * a due date is highlighted as in the Tracker's Redo column.
 */
export function DuePanel({ items, today }: { items: DueItem[]; today: string }) {
  if (!items.length) return <p className="text-13 text-fg-muted">Nothing to redo.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line-faint">
      {items.map((item) => (
        <li key={item.id} className="flex h-8 shrink-0 items-center gap-3 text-13">
          <span
            className={cn(
              "w-16 shrink-0 text-12 tabular-nums",
              item.dueOn <= today ? "font-medium text-warning" : "text-fg-subtle",
            )}
            title={`Redo ${formatDate(item.dueOn)}`}
          >
            {formatDateCompact(item.dueOn, today)}
          </span>
          <Link
            prefetch={false}
            href={`/tracker?problem=${item.problemId}`}
            className="min-w-0 flex-1 hover:underline"
          >
            <ProblemName name={item.title} number={item.number} />
          </Link>
          {item.difficulty ? (
            <Chip
              appearance="text"
              tint={difficultyTint[item.difficulty]}
              className="w-12 justify-end"
            >
              {item.difficulty}
            </Chip>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
