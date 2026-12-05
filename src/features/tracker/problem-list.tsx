"use client";

import { List, Table2 } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { ProblemName } from "@/components/ui/problem-name";
import { cn } from "@/lib/cn";
import { formatDateCompact } from "@/lib/dates";
import { difficultyTint, solveTint } from "@/lib/enums";
import type { Topic } from "@/lib/types";
import { groupSummary, type ProblemGroup } from "./grouping";
import type { PhoneView } from "./phone-view";

/** The Tracker on a phone: one row per Problem; a tap opens it. */
export function ProblemList({
  groups,
  topics,
  marked = null,
  highlightedProblemId = null,
  onOpen,
  className,
}: {
  groups: ProblemGroup[];
  topics: Map<string, Topic>;
  /** The Problem just logged: highlighted for a moment. */
  marked?: string | null;
  /** The Problem a `?highlight=` link points at: the Draft attempt's yellow until cleared. */
  highlightedProblemId?: string | null;
  onOpen: (group: ProblemGroup) => void;
  className?: string;
}) {
  return (
    <ul className={cn("divide-y divide-gray-6 border-gray-6 border-b", className)}>
      {groups.map((group) => {
        const { problem } = group;
        const { last, count } = groupSummary(group);
        const topic = problem.topic_id ? topics.get(problem.topic_id) : undefined;
        return (
          <li key={problem.id} data-list-problem={problem.id}>
            {/* Two 20px lines, a 4px gap and 8px padding: 60px, over the 56px a tap needs. */}
            <button
              type="button"
              onClick={() => onOpen(group)}
              className={cn(
                "flex w-full flex-col justify-center gap-1 px-4 py-2 text-left transition-colors duration-150 ease-out hover:bg-gray-2 focus-visible:-outline-offset-2 active:bg-gray-3",
                marked === problem.id
                  ? "bg-accent-subtle hover:bg-accent-subtle"
                  : highlightedProblemId === problem.id && "bg-highlight hover:bg-highlight",
              )}
            >
              <span className="flex w-full items-baseline gap-2 text-13">
                <ProblemName
                  name={problem.name}
                  number={problem.leetcode_number}
                  align={false}
                  className="flex-1 font-medium"
                />
                <span className="shrink-0 text-12 text-gray-10 tabular-nums">
                  {formatDateCompact(last.attempted_on)}
                </span>
              </span>
              <span className="flex w-full min-w-0 items-center gap-2">
                {topic ? <Chip tint={topic.hue}>{topic.name}</Chip> : null}
                {problem.difficulty ? (
                  <Chip appearance="text" tint={difficultyTint[problem.difficulty]}>
                    {problem.difficulty}
                  </Chip>
                ) : null}
                <span className="ml-auto flex shrink-0 items-center gap-2">
                  {last.solved ? (
                    <Chip appearance="dot" tint={solveTint[last.solved]}>
                      {last.solved}
                    </Chip>
                  ) : null}
                  {/* Only repeats: "1×" on every row would be noise. */}
                  {count > 1 ? (
                    <span className="text-12 text-gray-10 tabular-nums">
                      {count}×<span className="sr-only"> attempts</span>
                    </span>
                  ) : null}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const VIEWS: { value: PhoneView; label: string; Icon: typeof List }[] = [
  { value: "list", label: "List view", Icon: List },
  { value: "table", label: "Table view", Icon: Table2 },
];

/** List or Table, for phones only (the grid is always there from `sm` up). */
export function PhoneViewToggle({
  view,
  onChange,
}: {
  view: PhoneView;
  onChange: (view: PhoneView) => void;
}) {
  return (
    <div className="flex h-6 items-stretch overflow-hidden rounded-control border border-gray-6 sm:hidden">
      {VIEWS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={view === value}
          onClick={() => onChange(value)}
          className={cn(
            "flex items-center px-2 transition-colors duration-150 ease-out not-first:border-gray-6 not-first:border-l focus-visible:-outline-offset-2",
            view === value
              ? "bg-gray-4 text-gray-12"
              : "text-gray-10 hover:bg-gray-3 hover:text-gray-12",
          )}
        >
          <Icon aria-hidden="true" className="size-4" strokeWidth={1.5} />
        </button>
      ))}
    </div>
  );
}
