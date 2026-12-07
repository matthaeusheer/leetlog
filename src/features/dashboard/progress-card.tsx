"use client";

import Link from "next/link";
import { useState } from "react";
import { DIFFICULTIES, type Difficulty, difficultyTint } from "@/lib/enums";
import { goalCaption, type ProgressGoal } from "@/lib/settings/goal";
import { tintColor, tintStyle } from "@/lib/tints";
import type { SolvedByDifficulty } from "./queries";

const SIZE = 140;
const RADIUS = 60;
const STROKE = 8;
const SWEEP = 270; // open at the bottom, like LeetCode/NeetCode
const START = 225; // degrees clockwise from 12 o'clock: bottom-left
const GAP = 6;

const round = (value: number) => Math.round(value * 100) / 100;

function point(deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [round(SIZE / 2 + RADIUS * Math.cos(rad)), round(SIZE / 2 + RADIUS * Math.sin(rad))];
}

function arc(from: number, to: number) {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  return `M ${x1} ${y1} A ${RADIUS} ${RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

type Stat = { label: string; value: string };

/** Solved per difficulty (ring + list) and streak stats, in one quiet card. */
export function ProgressCard({
  solved,
  stats,
  goal,
  canChangeGoal = true,
}: {
  solved: SolvedByDifficulty[];
  stats: Stat[];
  goal: ProgressGoal;
  canChangeGoal?: boolean;
}) {
  const [active, setActive] = useState<Difficulty | null>(null);
  const rows = DIFFICULTIES.map(
    (difficulty) =>
      solved.find((row) => row.difficulty === difficulty) ?? {
        difficulty,
        clean: 0,
        assisted: 0,
        imported: 0,
        total: 0,
      },
  );
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const solvedCount = rows.reduce((sum, row) => sum + row.clean + row.assisted, 0);
  const present = rows.filter((row) => row.total > 0);
  const usable = SWEEP - GAP * Math.max(present.length - 1, 0);

  let cursor = START;
  const segments = present.map((row) => {
    const span = (row.total / total) * usable;
    const from = cursor;
    cursor += span + GAP;
    return {
      row,
      from,
      to: from + span,
      clean: from + (row.clean / row.total) * span,
      assisted: from + ((row.clean + row.assisted) / row.total) * span,
      imported: from + ((row.clean + row.assisted + (row.imported ?? 0)) / row.total) * span,
    };
  });
  const focus = rows.find((row) => row.difficulty === active);

  return (
    // Phones: the gauge on top, the list and the stats as two columns under it. From sm: one row.
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:flex sm:gap-x-6 sm:flex-wrap sm:items-center sm:justify-between">
      <ul className="flex min-w-0 flex-col gap-2 text-14 sm:min-w-col-sm">
        {rows.map((row) => (
          <li
            key={row.difficulty}
            className="flex items-baseline justify-between gap-3 sm:gap-6"
            onMouseEnter={() => setActive(row.difficulty)}
            onMouseLeave={() => setActive(null)}
          >
            <span
              className="tint-text font-medium"
              style={tintStyle(difficultyTint[row.difficulty])}
            >
              {row.difficulty}
            </span>
            <span className="text-gray-11 tabular-nums">
              {row.clean + row.assisted}/{row.total}
            </span>
          </li>
        ))}
      </ul>

      <div className="relative order-first col-span-2 shrink-0 justify-self-center sm:order-none">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="size-col-md"
          role="img"
          aria-label={`${solvedCount} solved ${goalCaption(goal)}`}
          onMouseLeave={() => setActive(null)}
        >
          {total === 0 ? (
            <path
              d={arc(START, START + SWEEP)}
              fill="none"
              stroke="var(--gray-4)"
              strokeWidth={STROKE}
              strokeLinecap="round"
            />
          ) : null}
          {segments.map(({ row, from, to, clean, assisted, imported }) => {
            const tint = difficultyTint[row.difficulty];
            const dim = active !== null && active !== row.difficulty;
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: hover detail; the list beside it has the same numbers
              <g
                key={row.difficulty}
                opacity={dim ? 0.3 : 1}
                className="transition-opacity duration-150"
                onMouseMove={() => setActive(row.difficulty)}
              >
                <path
                  d={arc(from, to)}
                  fill="none"
                  stroke={tintColor(tint, "track")}
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                />
                {/* Imported: the history, in gray; not counted as solved (how is unknown). */}
                {(row.imported ?? 0) > 0 ? (
                  <path
                    d={arc(from, Math.max(imported, from + 0.5))}
                    fill="none"
                    stroke="var(--gray-8)"
                    strokeWidth={STROKE}
                    strokeLinecap="round"
                  />
                ) : null}
                {row.clean + row.assisted > 0 ? (
                  <path
                    d={arc(from, Math.max(assisted, from + 0.5))}
                    fill="none"
                    stroke={tintColor(tint)}
                    strokeOpacity={0.45}
                    strokeWidth={STROKE}
                    strokeLinecap="round"
                  />
                ) : null}
                {row.clean > 0 ? (
                  <path
                    d={arc(from, Math.max(clean, from + 0.5))}
                    fill="none"
                    stroke={tintColor(tint)}
                    strokeWidth={STROKE}
                    strokeLinecap="round"
                  />
                ) : null}
                <path d={arc(from, to)} fill="none" stroke="transparent" strokeWidth={STROKE * 3} />
              </g>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-semibold text-32 tabular-nums tracking-tight">
            {focus ? focus.clean + focus.assisted : solvedCount}
          </span>
          <span className="text-13 text-gray-11 tabular-nums">/{focus ? focus.total : total}</span>
          <span className="text-13 text-gray-11">{focus ? focus.difficulty : "solved"}</span>
        </div>
        <p className="mt-2 text-center text-12 text-gray-11">
          {canChangeGoal ? (
            <Link
              prefetch={false}
              href="/settings"
              className="rounded-control underline decoration-gray-7 underline-offset-2 hover:text-gray-12"
              aria-label={`${goalCaption(goal)}. Change Progress Goal`}
            >
              {goalCaption(goal)}
            </Link>
          ) : (
            goalCaption(goal)
          )}
        </p>
      </div>

      <dl className="flex min-w-0 flex-col gap-2 text-14 sm:min-w-col-md sm:border-gray-6 sm:border-l sm:pl-6">
        {stats.map((stat) => (
          <div key={stat.label} className="flex items-baseline justify-between gap-3 sm:gap-6">
            <dt className="text-gray-11">{stat.label}</dt>
            <dd className="whitespace-nowrap text-gray-12 tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
