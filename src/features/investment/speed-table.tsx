"use client";

import { useRef, useState } from "react";
import { useChartTooltip } from "@/features/dashboard/chart-tooltip";
import { cn } from "@/lib/cn";
import { DIFFICULTIES, type Difficulty, difficultyTint } from "@/lib/enums";
import {
  type SkillTopic,
  type Speed,
  type SpeedCell,
  type SpeedLevel,
  speedLevel,
} from "@/lib/skills";
import { TINT, type Tint, tintStyle } from "@/lib/tints";

/** Slower is warmer; about the user's own median stays neutral. */
const LEVEL_TINT: Record<SpeedLevel, Tint> = {
  faster: TINT.green,
  even: null,
  slower: TINT.amber,
  slowest: TINT.red,
};

export type SpeedGroup = { label: string; speed: Speed | null };

const minutes = (value: number) => `${Math.round(value)} min`;
const solves = (count: number) => `${count} ${count === 1 ? "solve" : "solves"}`;
const spread = (cell: SpeedCell) =>
  cell.count > 1 ? `${Math.round(cell.low)}–${Math.round(cell.high)} min` : null;

function cellLabel(topic: string, group: string, difficulty: Difficulty, cell: SpeedCell | null) {
  const where = `${topic}, ${difficulty}, ${group}`;
  if (!cell) return `${where}: no solves`;
  const range = spread(cell);
  return `${where}: median ${minutes(cell.median)}, ${solves(cell.count)}${range ? `, ${range}` : ""}`;
}

function Values({ group, cell }: { group: string; cell: SpeedCell }) {
  const range = spread(cell);
  return (
    <div className="flex flex-col gap-1 py-1 tabular-nums">
      <span className="text-gray-11">{group}</span>
      <span>
        Median <span className="font-medium">{minutes(cell.median)}</span>
      </span>
      <span>{solves(cell.count)}</span>
      {range ? <span>{range}</span> : null}
    </div>
  );
}

/**
 * Median Solve time per Topic and difficulty, one group of columns per Speed (the range, the
 * latest solves), each cell tinted against the user's median for its difficulty in that group.
 * Rows follow `topics`, so they line up with the Investment lanes; `labels` off reuses theirs.
 */
export function SpeedTable({
  topics,
  groups,
  labels,
}: {
  topics: SkillTopic[];
  groups: SpeedGroup[];
  labels: boolean;
}) {
  const { show, hide, node } = useChartTooltip();
  const table = useRef<HTMLTableElement>(null);
  const [tabStop, setTabStop] = useState("0:0");
  const columns = groups.length * DIFFICULTIES.length;
  const stop = Number(tabStop.split(":")[0]) < topics.length ? tabStop : "0:0";
  const cells = groups.map(
    ({ speed }) => new Map(speed?.rows.map((row) => [row.topic.id, row.cells]) ?? []),
  );

  // Arrow keys move between the cells: one tab stop for the whole table, where focus last was.
  function onKeyDown(event: React.KeyboardEvent, row: number, column: number) {
    const target = {
      ArrowLeft: [row, Math.max(column - 1, 0)],
      ArrowRight: [row, Math.min(column + 1, columns - 1)],
      ArrowUp: [Math.max(row - 1, 0), column],
      ArrowDown: [Math.min(row + 1, topics.length - 1), column],
      Home: [row, 0],
      End: [row, columns - 1],
    }[event.key];
    if (event.key === "Escape") hide();
    if (!target) return;
    event.preventDefault();
    table.current?.querySelector<HTMLElement>(`[data-cell="${target[0]}:${target[1]}"]`)?.focus();
  }

  return (
    <>
      <table
        ref={table}
        className={cn("table-fixed text-13 tabular-nums", labels && "w-full")}
        onMouseLeave={hide}
      >
        {/* A fixed table sizes its columns from here: the cells narrow, the Topic names get the rest. */}
        <colgroup>
          {labels ? <col /> : null}
          {Array.from({ length: columns }, (_, column) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the columns never reorder
            <col key={column} className="w-col-time" />
          ))}
        </colgroup>
        <thead className="text-12">
          <tr className={cn("h-6", groups.length === 1 && "sr-only")}>
            {labels ? <td /> : null}
            {groups.map((group, index) => (
              <th
                key={group.label}
                scope="colgroup"
                colSpan={DIFFICULTIES.length}
                className={cn("font-normal text-gray-11", index > 0 && "border-gray-5 border-l")}
              >
                {group.label}
              </th>
            ))}
          </tr>
          <tr className="h-6">
            {labels ? (
              <th scope="col">
                <span className="sr-only">Topic</span>
              </th>
            ) : null}
            {groups.flatMap((group, index) =>
              DIFFICULTIES.map((difficulty, column) => (
                <th
                  key={`${group.label} ${difficulty}`}
                  scope="col"
                  className={cn(
                    "w-col-time px-0.5 text-center font-medium tint-text",
                    index > 0 && column === 0 && "border-gray-5 border-l",
                  )}
                  style={tintStyle(difficultyTint[difficulty])}
                >
                  <abbr title={difficulty} className="no-underline">
                    {difficulty[0]}
                  </abbr>
                </th>
              )),
            )}
          </tr>
        </thead>
        <tbody>
          {topics.map((topic, row) => (
            <tr key={topic.id} className="h-8">
              {labels ? (
                <th
                  scope="row"
                  className="truncate pr-2 pb-1 text-left align-bottom font-normal text-gray-11"
                >
                  {topic.name}
                </th>
              ) : null}
              {groups.flatMap((group, index) =>
                DIFFICULTIES.map((difficulty, offset) => {
                  const column = index * DIFFICULTIES.length + offset;
                  const cell = cells[index].get(topic.id)?.[difficulty] ?? null;
                  const level = speedLevel(cell, group.speed?.overall[difficulty] ?? null);
                  const values = cell ? <Values group={group.label} cell={cell} /> : null;
                  return (
                    <td
                      key={`${group.label} ${difficulty}`}
                      className={cn(
                        "px-0.5 pb-0.5 text-center align-bottom",
                        index > 0 && offset === 0 && "border-gray-5 border-l",
                      )}
                    >
                      <span
                        data-cell={`${row}:${column}`}
                        role="img"
                        aria-label={cellLabel(topic.name, group.label, difficulty, cell)}
                        tabIndex={stop === `${row}:${column}` ? 0 : -1}
                        className={cn(
                          "inline-block w-full rounded-chip py-0.5 text-center",
                          cell ? "text-gray-12" : "text-gray-8",
                          level && LEVEL_TINT[level] !== null && "tint-chip",
                        )}
                        style={level ? tintStyle(LEVEL_TINT[level]) : undefined}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={(event) => (values ? show(event, values, "target") : hide())}
                        onFocus={(event) => {
                          setTabStop(`${row}:${column}`);
                          if (values) show(event, values, "target");
                          else hide();
                        }}
                        onBlur={hide}
                        onKeyDown={(event) => onKeyDown(event, row, column)}
                      >
                        {cell ? `${Math.round(cell.median)}m` : "–"}
                      </span>
                    </td>
                  );
                }),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {node}
    </>
  );
}
