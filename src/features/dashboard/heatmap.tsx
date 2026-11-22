"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDayOrdinal } from "@/lib/dates";
import {
  type DailyCount,
  type HeatCell,
  heatmapMonths,
  yearSummary,
  yearsWithData,
} from "@/lib/stats";
import { useChartTooltip } from "./chart-tooltip";

const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const MONTH_GAP = 10;
const LEFT = 28;
const TOP = 16;
const MAX_NAMES = 5;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LEVEL_FILL = [
  "var(--heat-0)",
  "var(--heat-1)",
  "var(--heat-2)",
  "var(--heat-3)",
  "var(--heat-4)",
];

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function cellLabel(cell: HeatCell) {
  const names = cell.names.slice(0, MAX_NAMES).join(", ");
  const more = cell.names.length > MAX_NAMES ? ", and more" : "";
  return `${plural(cell.count, "attempt")} on ${formatDayOrdinal(cell.day)}: ${names}${more}`;
}

/** Hover overlay: just the Problem names, one per line, then "..." if there are more. */
function CellNames({ cell }: { cell: HeatCell }) {
  return (
    <div className="flex flex-col gap-0.5">
      {cell.names.slice(0, MAX_NAMES).map((name) => (
        <span key={name}>{name}</span>
      ))}
      {cell.names.length > MAX_NAMES ? <span>...</span> : null}
    </div>
  );
}

/** Contribution graph, one year at a time, one block per month. */
export function Heatmap({ daily, today }: { daily: DailyCount[]; today: string }) {
  const years = useMemo(() => yearsWithData(daily, today), [daily, today]);
  const [year, setYear] = useState(years[0]);
  const months = useMemo(() => heatmapMonths(year, daily), [year, daily]);
  const summary = useMemo(() => yearSummary(year, daily, today), [year, daily, today]);
  const { show, hide, node } = useChartTooltip();
  const containerRef = useRef<HTMLDivElement>(null);

  // Left edge (in grid units) of every month block.
  const starts: number[] = [];
  let cursor = LEFT;
  for (const { weeks } of months) {
    starts.push(cursor);
    cursor += weeks.length * STEP - GAP + MONTH_GAP;
  }
  const width = cursor - MONTH_GAP;
  const height = TOP + 7 * STEP - GAP;

  // On narrow screens the year scrolls horizontally: start at the recent end.
  useEffect(() => {
    const element = containerRef.current;
    if (element && year === years[0]) element.scrollLeft = element.scrollWidth;
  }, [year, years]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-14 text-gray-11">
          <span>
            <span className="text-20 font-medium text-gray-12">{summary.attempts}</span>{" "}
            {summary.attempts === 1 ? "attempt" : "attempts"} in {year}
          </span>
          <span>
            Active days <span className="font-medium text-gray-12">{summary.activeDays}</span>
          </span>
          <span>
            Current streak <span className="font-medium text-gray-12">{summary.currentStreak}</span>
          </span>
          <span>
            Max streak <span className="font-medium text-gray-12">{summary.maxStreak}</span>
          </span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" aria-label={`Year: ${year}`}>
              {year}
              <ChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-0">
            {years.map((option) => (
              <DropdownMenuItem
                key={option}
                aria-current={option === year ? "true" : undefined}
                onSelect={() => setYear(option)}
              >
                {option}
                {option === year ? <Check aria-hidden="true" className="ml-auto" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div ref={containerRef} className="overflow-x-auto">
        {/* biome-ignore lint/a11y/useSemanticElements: an SVG cannot be a fieldset; "group" (not "img") keeps the focusable cells exposed */}
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full min-w-sheet"
          role="group"
          aria-label={`Attempts per day in ${year}`}
          onMouseLeave={hide}
        >
          {["Mon", "Wed", "Fri"].map((label, index) => (
            <text
              key={label}
              x={0}
              y={TOP + (index * 2 + 1) * STEP - 3 + CELL / 2}
              fill="var(--gray-11)"
              fontSize={10}
            >
              {label}
            </text>
          ))}
          {months.map(({ month, weeks }, block) => (
            <g key={month}>
              <text x={starts[block]} y={10} fill="var(--gray-11)" fontSize={10}>
                {MONTHS[month]}
              </text>
              {weeks.map((week, column) =>
                week.map((cell, row) =>
                  cell ? (
                    // biome-ignore lint/a11y/noStaticElementInteractions: focusable cells expose their value via aria-label
                    <rect
                      key={cell.day}
                      x={starts[block] + column * STEP}
                      y={TOP + row * STEP}
                      width={CELL}
                      height={CELL}
                      rx={2}
                      fill={LEVEL_FILL[cell.level]}
                      stroke={cell.day === today ? "var(--gray-12)" : "none"}
                      strokeWidth={cell.day === today ? 1 : 0}
                      className="outline-none focus-visible:stroke-gray-12 focus-visible:stroke-2"
                      tabIndex={cell.count ? 0 : -1}
                      role={cell.count ? "img" : undefined}
                      aria-label={cell.count ? cellLabel(cell) : undefined}
                      // A click does nothing special: no focus ring from the mouse.
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={(event) => {
                        if (cell.count) show(event, <CellNames cell={cell} />);
                      }}
                      onFocus={(event) => {
                        if (cell.count) show(event, <CellNames cell={cell} />);
                      }}
                      onBlur={hide}
                    />
                  ) : null,
                ),
              )}
            </g>
          ))}
        </svg>
        {node}
      </div>
      <div className="flex items-center justify-end gap-1 text-12 text-gray-11">
        <span>Less</span>
        {LEVEL_FILL.map((fill) => (
          <svg key={fill} viewBox="0 0 11 11" className="size-3" aria-hidden="true">
            <rect width={11} height={11} rx={2} fill={fill} />
          </svg>
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
