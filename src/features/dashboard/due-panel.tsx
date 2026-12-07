import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { ProblemName } from "@/components/ui/problem-name";
import { daysBetween, formatDate } from "@/lib/dates";
import { difficultyTint } from "@/lib/enums";
import type { DueItem } from "./queries";

function overdue(dueOn: string, today: string) {
  const days = daysBetween(dueOn, today);
  return days <= 0 ? "today" : `${days}d ago`;
}

/** Problems whose redo date has come and that haven't been attempted since (handover §4.5). */
export function DuePanel({ items, today }: { items: DueItem[]; today: string }) {
  if (!items.length) return <p className="text-13 text-fg-muted">Nothing to redo.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line-faint">
      {items.map((item) => (
        <li key={item.id} className="flex h-10 items-center gap-3 text-13">
          <Link
            prefetch={false}
            href={`/tracker?problem=${item.problemId}`}
            className="min-w-0 flex-1 hover:underline"
            title="Open in the tracker"
          >
            <ProblemName name={item.title} number={item.number} />
          </Link>
          {item.difficulty ? (
            <Chip appearance="text" tint={difficultyTint[item.difficulty]}>
              {item.difficulty}
            </Chip>
          ) : null}
          <span
            className="w-16 shrink-0 text-right text-12 text-fg-muted tabular-nums"
            title={`Redo due ${formatDate(item.dueOn)}`}
          >
            {overdue(item.dueOn, today)}
          </span>
        </li>
      ))}
    </ul>
  );
}
