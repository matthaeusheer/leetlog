"use client";

import { useRef, useState } from "react";
import { useChartTooltip } from "@/features/dashboard/chart-tooltip";
import { cn } from "@/lib/cn";
import { DIFFICULTIES, type Difficulty, difficultyTint } from "@/lib/enums";
import { type Speed, type SpeedCell, type SpeedLevel, speedLevel } from "@/lib/skills";
import { TINT, type Tint, tintStyle } from "@/lib/tints";

/** Slower is warmer; about the user's own median stays neutral. */
const LEVEL_TINT: Record<SpeedLevel, Tint> = {
  faster: TINT.green,
  even: null,
  slower: TINT.amber,
  slowest: TINT.red,
};

const minutes = (value: number) => `${Math.round(value)} min`;
const solves = (count: number) => `${count} ${count === 1 ? "solve" : "solves"}`;
const range = (cell: SpeedCell) =>
  cell.count > 1 ? `${Math.round(cell.low)}–${Math.round(cell.high)} min` : null;

function cellLabel(topic: string, difficulty: Difficulty, cell: SpeedCell | null) {
  if (!cell) return `${topic}, ${difficulty}: no solves`;
  const spread = range(cell);
  return `${topic}, ${difficulty}: median ${minutes(cell.median)}, ${solves(cell.count)}${spread ? `, ${spread}` : ""}`;
}

function Values({ cell }: { cell: SpeedCell }) {
  const spread = range(cell);
  return (
    <div className="flex flex-col gap-1 py-1 tabular-nums">
      <span>
        Median <span className="font-medium">{minutes(cell.median)}</span>
      </span>
      <span>{solves(cell.count)}</span>
      {spread ? <span>{spread}</span> : null}
    </div>
  );
}

/** Median Solve time per Topic and difficulty, tinted against the user's median for it. */
export function SpeedTable({ speed }: { speed: Speed }) {
  const { show, hide, node } = useChartTooltip();
  const table = useRef<HTMLTableElement>(null);
  const [tabStop, setTabStop] = useState("0:0");
  const lastColumn = DIFFICULTIES.length - 1;
  // A narrower range can drop the No topic row the stop was on.
  const stop = Number(tabStop.split(":")[0]) < speed.rows.length ? tabStop : "0:0";

  // Arrow keys move between the cells: one tab stop for the whole table, where focus last was.
  function onKeyDown(event: React.KeyboardEvent, row: number, column: number) {
    const target = {
      ArrowLeft: [row, Math.max(column - 1, 0)],
      ArrowRight: [row, Math.min(column + 1, lastColumn)],
      ArrowUp: [Math.max(row - 1, 0), column],
      ArrowDown: [Math.min(row + 1, speed.rows.length - 1), column],
      Home: [row, 0],
      End: [row, lastColumn],
    }[event.key];
    if (event.key === "Escape") hide();
    if (!target) return;
    event.preventDefault();
    table.current?.querySelector<HTMLElement>(`[data-cell="${target[0]}:${target[1]}"]`)?.focus();
  }

  return (
    <>
      {/* Compact: the numbers stay next to their Topic, also on a wide screen. */}
      <table
        ref={table}
        className="w-full table-fixed text-13 tabular-nums sm:w-auto"
        onMouseLeave={hide}
      >
        <thead>
          <tr className="h-8 text-12">
            <th scope="col" className="w-2/5 sm:w-col-lg">
              <span className="sr-only">Topic</span>
            </th>
            {DIFFICULTIES.map((difficulty) => (
              <th
                key={difficulty}
                scope="col"
                className="px-1 text-right font-medium tint-text sm:w-col-xs"
                style={tintStyle(difficultyTint[difficulty])}
              >
                {difficulty}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {speed.rows.map(({ topic, cells }, row) => (
            <tr key={topic.id} className="h-8">
              <th scope="row" className="truncate pr-2 text-left font-normal text-gray-11">
                {topic.name}
              </th>
              {DIFFICULTIES.map((difficulty, column) => {
                const cell = cells[difficulty];
                const level = speedLevel(cell, speed.overall[difficulty]);
                return (
                  <td key={difficulty} className="px-1 text-right">
                    <span
                      data-cell={`${row}:${column}`}
                      role="img"
                      aria-label={cellLabel(topic.name, difficulty, cell)}
                      tabIndex={stop === `${row}:${column}` ? 0 : -1}
                      className={cn(
                        "inline-block min-w-col-time rounded-chip px-2 py-1 text-right",
                        cell ? "text-gray-12" : "text-gray-8",
                        level && LEVEL_TINT[level] !== null && "tint-chip",
                      )}
                      style={level ? tintStyle(LEVEL_TINT[level]) : undefined}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={(event) =>
                        cell ? show(event, <Values cell={cell} />, "target") : hide()
                      }
                      onFocus={(event) => {
                        setTabStop(`${row}:${column}`);
                        if (cell) show(event, <Values cell={cell} />, "target");
                        else hide();
                      }}
                      onBlur={hide}
                      onKeyDown={(event) => onKeyDown(event, row, column)}
                    >
                      {cell ? `${Math.round(cell.median)}m` : "–"}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {node}
    </>
  );
}
