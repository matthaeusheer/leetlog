"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDateLong } from "@/lib/dates";
import { type DailyCount, heatmapWeeks, monthStarts, yearsWithData } from "@/lib/stats";
import { useChartTooltip } from "./chart-tooltip";

const CELL = 11;
const GAP = 3;
const LEFT = 28;
const TOP = 16;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LEVEL_FILL = [
  "var(--heat-0)",
  "var(--heat-1)",
  "var(--heat-2)",
  "var(--heat-3)",
  "var(--heat-4)",
];

/** GitHub-style contribution graph, one year at a time. */
export function Heatmap({ daily, today }: { daily: DailyCount[]; today: string }) {
  const years = useMemo(() => yearsWithData(daily, today), [daily, today]);
  const [year, setYear] = useState(years[0]);
  const weeks = useMemo(() => heatmapWeeks(year, daily), [year, daily]);
  const months = useMemo(() => monthStarts(weeks), [weeks]);
  const total = daily
    .filter((entry) => entry.day.startsWith(`${year}-`))
    .reduce((sum, entry) => sum + entry.count, 0);
  const { containerRef, show, hide, node } = useChartTooltip();
  const width = LEFT + weeks.length * (CELL + GAP);

  // On narrow screens the year scrolls horizontally: start at the recent end.
  useEffect(() => {
    const element = containerRef.current;
    if (element && year === years[0]) element.scrollLeft = element.scrollWidth;
  }, [containerRef, year, years]);
  const height = TOP + 7 * (CELL + GAP);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-13 text-gray-11 tabular-nums">
          {total} attempt{total === 1 ? "" : "s"} in {year}
        </p>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to a view toggle */}
        <div className="flex gap-1" role="group" aria-label="Year">
          {years.map((option) => (
            <Button
              key={option}
              size="sm"
              variant={option === year ? "secondary" : "ghost"}
              aria-pressed={option === year}
              onClick={() => setYear(option)}
            >
              {option}
            </Button>
          ))}
        </div>
      </div>
      <div ref={containerRef} className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full min-w-sheet"
          role="img"
          aria-label={`Attempts per day in ${year}`}
          onMouseLeave={hide}
        >
          {months.map(({ month, week }) => (
            <text
              key={month}
              x={LEFT + week * (CELL + GAP)}
              y={10}
              fill="var(--gray-11)"
              fontSize={10}
            >
              {MONTHS[month]}
            </text>
          ))}
          {["Mon", "Wed", "Fri"].map((label, index) => (
            <text
              key={label}
              x={0}
              y={TOP + (index * 2 + 1) * (CELL + GAP) - 3 + CELL / 2}
              fill="var(--gray-11)"
              fontSize={10}
            >
              {label}
            </text>
          ))}
          {weeks.map((week, column) =>
            week.map((cell, row) =>
              cell ? (
                // biome-ignore lint/a11y/noStaticElementInteractions: focusable cells expose their value via aria-label
                <rect
                  key={cell.day}
                  x={LEFT + column * (CELL + GAP)}
                  y={TOP + row * (CELL + GAP)}
                  width={CELL}
                  height={CELL}
                  rx={2}
                  fill={LEVEL_FILL[cell.level]}
                  stroke={cell.day === today ? "var(--gray-12)" : "none"}
                  strokeWidth={cell.day === today ? 1 : 0}
                  tabIndex={cell.count ? 0 : -1}
                  aria-label={`${cell.day}: ${cell.count} attempts`}
                  onMouseEnter={(event) =>
                    show(
                      event,
                      <div className="flex flex-col gap-1">
                        <span className="font-medium tabular-nums">
                          {cell.count} attempt{cell.count === 1 ? "" : "s"} ·{" "}
                          {formatDateLong(cell.day)}
                        </span>
                        {cell.names.slice(0, 6).map((name, index) => (
                          // biome-ignore lint/suspicious/noArrayIndexKey: same problem can repeat in a day
                          <span key={index} className="opacity-80">
                            {name}
                          </span>
                        ))}
                        {cell.names.length > 6 ? (
                          <span className="opacity-80">+{cell.names.length - 6} more</span>
                        ) : null}
                      </div>,
                    )
                  }
                  onFocus={(event) =>
                    show(event, `${cell.count} attempts · ${formatDateLong(cell.day)}`)
                  }
                  onBlur={hide}
                />
              ) : null,
            ),
          )}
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
