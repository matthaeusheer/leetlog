import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { ProblemName } from "@/components/ui/problem-name";
import { formatDateShort } from "@/lib/dates";
import {
  DIFFICULTIES,
  type Difficulty,
  difficultyTint,
  type SolveStatus,
  solveTint,
} from "@/lib/enums";
import { median } from "@/lib/stats";
import { tintStyle } from "@/lib/tints";
import type { RecentAttempt } from "./queries";

export function Recent({
  recent,
  minutesByDifficulty,
}: {
  recent: RecentAttempt[];
  minutesByDifficulty: Record<Difficulty, number[]>;
}) {
  if (!recent.length) return <p className="text-13 text-gray-11">No attempts yet.</p>;
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-gray-4">
        {recent.map((attempt) => (
          <li key={attempt.id} className="flex h-8 items-center gap-3 text-13">
            <span className="w-12 shrink-0 text-12 text-gray-10 tabular-nums">
              {formatDateShort(attempt.date)}
            </span>
            <Link
              href={`/tracker?problem=${attempt.problemId}`}
              className="min-w-0 flex-1 hover:underline"
            >
              <ProblemName name={attempt.name} number={attempt.number} />
            </Link>
            {attempt.solved ? (
              <Chip appearance="dot" tint={solveTint[attempt.solved as SolveStatus]}>
                {attempt.solved}
              </Chip>
            ) : null}
            <span className="w-8 text-right text-12 text-gray-10 tabular-nums">
              {attempt.minutes !== null ? `${attempt.minutes}′` : ""}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-4 text-12 text-gray-10">
        <span>Median time</span>
        {DIFFICULTIES.map((difficulty) => {
          const value = median(minutesByDifficulty[difficulty]);
          return (
            <span key={difficulty} className="tabular-nums">
              <span className="tint-text" style={tintStyle(difficultyTint[difficulty])}>
                {difficulty}
              </span>{" "}
              {value === null ? "–" : `${Math.round(value)} min`}
            </span>
          );
        })}
      </p>
    </div>
  );
}
