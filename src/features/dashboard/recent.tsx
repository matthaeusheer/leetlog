import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { ProblemName } from "@/components/ui/problem-name";
import { formatDateCompact } from "@/lib/dates";
import { difficultyTint } from "@/lib/enums";
import { ATTEMPT_HREF } from "@/lib/links";
import type { RecentAttempt } from "./queries";

export function Recent({ recent }: { recent: RecentAttempt[] }) {
  if (!recent.length) return <p className="text-13 text-gray-11">No attempts yet.</p>;
  return (
    <ul className="flex h-full flex-col divide-y divide-gray-4">
      {recent.map((attempt) => (
        <li key={attempt.id} className="flex max-h-10 min-h-8 flex-1 items-center gap-3 text-13">
          <span className="w-16 shrink-0 text-12 text-gray-10 tabular-nums">
            {formatDateCompact(attempt.date)}
          </span>
          <Link
            prefetch={false}
            href={ATTEMPT_HREF(attempt.problemId, attempt.id)}
            className="min-w-0 flex-1 hover:underline"
          >
            <ProblemName name={attempt.name} number={attempt.number} />
          </Link>
          {attempt.difficulty ? (
            <Chip
              appearance="text"
              tint={difficultyTint[attempt.difficulty]}
              className="w-12 justify-end"
            >
              {attempt.difficulty}
            </Chip>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
