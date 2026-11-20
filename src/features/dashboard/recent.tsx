import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { formatDate } from "@/lib/dates";
import {
  DIFFICULTIES,
  type Difficulty,
  difficultyHue,
  type SolveStatus,
  solveHue,
} from "@/lib/enums";
import { median } from "@/lib/stats";
import type { RecentAttempt } from "./queries";

export function Recent({
  recent,
  minutesByDifficulty,
}: {
  recent: RecentAttempt[];
  minutesByDifficulty: Record<Difficulty, number[]>;
}) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-3 gap-3">
        {DIFFICULTIES.map((difficulty) => {
          const value = median(minutesByDifficulty[difficulty]);
          return (
            <div
              key={difficulty}
              className="flex flex-col gap-1 rounded-control border border-gray-6 px-3 py-2"
            >
              <dt className="font-medium text-12 text-gray-11">
                Median {difficulty.toLowerCase()}
              </dt>
              <dd className="font-semibold text-16 tabular-nums">
                {value === null ? (
                  <span className="text-gray-9">–</span>
                ) : (
                  `${Math.round(value)} min`
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {recent.length ? (
        <ul className="flex flex-col divide-y divide-gray-6">
          {recent.map((attempt) => (
            <li key={attempt.id} className="flex items-center gap-2 py-2 text-13">
              <span className="w-col-xs shrink-0 text-12 text-gray-11 tabular-nums">
                {formatDate(attempt.date)}
              </span>
              <Link
                href={`/tracker?problem=${attempt.problemId}`}
                className="min-w-0 flex-1 truncate hover:underline"
              >
                {attempt.name}
              </Link>
              {attempt.difficulty ? (
                <Chip hue={difficultyHue[attempt.difficulty]}>{attempt.difficulty}</Chip>
              ) : null}
              {attempt.solved ? (
                <Chip hue={solveHue[attempt.solved as SolveStatus]}>{attempt.solved}</Chip>
              ) : null}
              <span className="w-12 text-right text-12 text-gray-11 tabular-nums">
                {attempt.minutes !== null ? `${attempt.minutes}m` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-13 text-gray-11">No attempts yet.</p>
      )}
    </div>
  );
}
