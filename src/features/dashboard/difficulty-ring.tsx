"use client";

import { useState } from "react";
import { DIFFICULTIES, type Difficulty } from "@/lib/enums";
import { useChartTooltip } from "./chart-tooltip";
import type { SolvedByDifficulty } from "./queries";

const SOLID: Record<Difficulty, string> = {
  Easy: "var(--green-solid)",
  Medium: "var(--amber-solid)",
  Hard: "var(--red-solid)",
};
const DOT: Record<Difficulty, string> = {
  Easy: "bg-green-solid",
  Medium: "bg-amber-solid",
  Hard: "bg-red-solid",
};

const SIZE = 160;
const RADIUS = 66;
const STROKE = 10;
const GAP_DEG = 6;

function arc(startDeg: number, endDeg: number) {
  const polar = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    // Rounded so server and browser render identical paths (no hydration mismatch).
    const round = (value: number) => Math.round(value * 100) / 100;
    return [round(SIZE / 2 + RADIUS * Math.cos(rad)), round(SIZE / 2 + RADIUS * Math.sin(rad))];
  };
  const [x1, y1] = polar(startDeg);
  const [x2, y2] = polar(endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${x2} ${y2}`;
}

/**
 * LeetCode-style segmented ring. Each difficulty owns an arc sized by its
 * total; the arc fills with clean solves (solid) then assisted solves (tint).
 */
export function DifficultyRing({ solved }: { solved: SolvedByDifficulty[] }) {
  const [active, setActive] = useState<Difficulty | null>(null);
  const { containerRef, show, hide, node } = useChartTooltip();
  const rows = DIFFICULTIES.map(
    (difficulty) =>
      solved.find((row) => row.difficulty === difficulty) ?? {
        difficulty,
        clean: 0,
        assisted: 0,
        total: 0,
      },
  );
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const solvedCount = rows.reduce((sum, row) => sum + row.clean + row.assisted, 0);
  const segments = rows.filter((row) => row.total > 0);
  const available = 360 - GAP_DEG * segments.length;

  let cursor = GAP_DEG / 2;
  const arcs = segments.map((row) => {
    const span = (row.total / total) * available;
    const start = cursor;
    cursor += span + GAP_DEG;
    const cleanEnd = start + (row.clean / row.total) * span;
    const assistedEnd = cleanEnd + (row.assisted / row.total) * span;
    return { row, start, end: start + span, cleanEnd, assistedEnd };
  });

  const focus = active ? rows.find((row) => row.difficulty === active) : null;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div ref={containerRef} className="relative shrink-0">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="size-col-md"
          role="img"
          aria-label={`${solvedCount} of ${total} problems solved`}
          onMouseLeave={() => {
            setActive(null);
            hide();
          }}
        >
          {total === 0 ? (
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="var(--gray-4)"
              strokeWidth={STROKE}
            />
          ) : null}
          {arcs.map(({ row, start, end, cleanEnd, assistedEnd }) => {
            const dim = active !== null && active !== row.difficulty;
            const hover = (event: React.MouseEvent) => {
              setActive(row.difficulty);
              show(
                event,
                <span className="tabular-nums">
                  {row.difficulty}: {row.clean} clean · {row.assisted} with help · {row.total} total
                </span>,
              );
            };
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: hover detail; the legend list carries the same data as text
              <g
                key={row.difficulty}
                opacity={dim ? 0.35 : 1}
                className="transition-opacity duration-150"
                onMouseMove={hover}
              >
                <path
                  d={arc(start, end)}
                  fill="none"
                  stroke="var(--gray-4)"
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                />
                {row.assisted > 0 ? (
                  <path
                    d={arc(start, Math.max(assistedEnd, start + 0.5))}
                    fill="none"
                    stroke={SOLID[row.difficulty]}
                    strokeOpacity={0.4}
                    strokeWidth={STROKE}
                    strokeLinecap="round"
                  />
                ) : null}
                {row.clean > 0 ? (
                  <path
                    d={arc(start, Math.max(cleanEnd, start + 0.5))}
                    fill="none"
                    stroke={SOLID[row.difficulty]}
                    strokeWidth={STROKE}
                    strokeLinecap="round"
                  />
                ) : null}
                {/* Wide transparent hit target. */}
                <path
                  d={arc(start, end)}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={STROKE * 3}
                />
              </g>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-semibold text-32 tabular-nums tracking-tight">
            {focus ? focus.clean + focus.assisted : solvedCount}
          </span>
          <span className="text-12 text-gray-11 tabular-nums">
            {focus ? `${focus.difficulty} of ${focus.total}` : `of ${total} solved`}
          </span>
        </div>
        {node}
      </div>
      <ul className="flex min-w-col-md flex-1 flex-col gap-2">
        {rows.map((row) => (
          <li
            key={row.difficulty}
            className="flex items-center gap-2 text-13"
            onMouseEnter={() => setActive(row.difficulty)}
            onMouseLeave={() => setActive(null)}
          >
            <span className={`size-2 rounded-full ${DOT[row.difficulty]}`} aria-hidden="true" />
            <span className="w-16 text-gray-12">{row.difficulty}</span>
            <span className="ml-auto text-gray-12 tabular-nums">
              {row.clean + row.assisted}
              <span className="text-gray-10">/{row.total}</span>
            </span>
            <span className="w-16 text-right text-12 text-gray-10 tabular-nums">
              {row.assisted ? `${row.assisted} w/ help` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
