"use client";

import { useEffect, useRef, useState } from "react";
import { useChartTooltip } from "@/features/dashboard/chart-tooltip";
import { cn } from "@/lib/cn";
import { formatDayOrdinal } from "@/lib/dates";
import type { Investment, Lane, Week } from "@/lib/skills";
import { monotonePath, monthTicks } from "@/lib/solve-time";
import { tintColor } from "@/lib/tints";

/** The drawing is 100 x 100 per lane and stretches to the box; strokes keep their width. */
const SIZE = 100;
const WEEK_DAYS = 7;
/** More month labels than this crowd a phone: every other one shows there. */
const PHONE_TICKS = 6;

type Active = { lane: number; week: number };

const dates = (week: Week) => `${formatDayOrdinal(week.from)} – ${formatDayOrdinal(week.to)}`;
const attempts = (count: number, total: number) =>
  total ? `${count} of ${total} ${total === 1 ? "Attempt" : "Attempts"}` : "No Attempts";

function laneLabel(lane: Lane, weeks: Week[], week: number | null) {
  if (week === null) {
    const count = lane.weeks.reduce((sum, entry) => sum + entry.count, 0);
    const total = weeks.reduce((sum, entry) => sum + entry.total, 0);
    return `${lane.topic.name}: ${attempts(count, total)}`;
  }
  return `${lane.topic.name}, ${dates(weeks[week])}: ${attempts(lane.weeks[week].count, weeks[week].total)}`;
}

function Values({ lane, weeks, week }: { lane: Lane; weeks: Week[]; week: number }) {
  return (
    <div className="flex flex-col gap-1 py-1 tabular-nums">
      <span className="font-medium">{lane.topic.name}</span>
      <span>{dates(weeks[week])}</span>
      <span>{attempts(lane.weeks[week].count, weeks[week].total)}</span>
    </div>
  );
}

/** Each Topic's share of every week's Attempts, one lane per Topic (a ridgeline). */
export function InvestmentChart({ investment }: { investment: Investment }) {
  const { weeks, lanes } = investment;
  const last = weeks.length - 1;
  const [active, setActive] = useState<Active | null>(null);
  const [tabStop, setTabStop] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const boxes = useRef<(HTMLDivElement | null)[]>([]);
  const { showAt, hide, node } = useChartTooltip();

  // Touch has no "leave": a tap anywhere else closes the values.
  useEffect(() => {
    if (active === null) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) {
        setActive(null);
        hide();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [active, hide]);

  // Lanes share one scale, so heights compare across Topics; the highest share fills a lane.
  const highest = Math.max(...lanes.flatMap((lane) => lane.weeks.map((week) => week.share)));
  const x = (week: number) => (week / last) * SIZE;
  const y = (share: number) => SIZE - (highest ? share / highest : 0) * SIZE;
  const shapes = lanes.map((lane) => {
    const line = monotonePath(lane.weeks.map((week, index) => ({ x: x(index), y: y(week.share) })));
    return { line, area: `${line}L${SIZE} ${SIZE}L0 ${SIZE}Z` };
  });
  const ticks = monthTicks(weeks, WEEK_DAYS);

  function open(lane: number, week: number) {
    setActive({ lane, week });
    const box = boxes.current[lane]?.getBoundingClientRect();
    if (!box) return;
    const share = lanes[lane].weeks[week].share;
    showAt(
      box.left + (x(week) / SIZE) * box.width,
      box.top + (y(share) / SIZE) * box.height,
      <Values lane={lanes[lane]} weeks={weeks} week={week} />,
    );
  }
  function close() {
    setActive(null);
    hide();
  }
  function onMouseMove(event: React.MouseEvent<HTMLDivElement>, lane: number) {
    const box = event.currentTarget.getBoundingClientRect();
    const week = Math.round(((event.clientX - box.left) / box.width) * last);
    const clamped = Math.min(Math.max(week, 0), last);
    if (active?.lane !== lane || active.week !== clamped) open(lane, clamped);
  }
  function onKeyDown(event: React.KeyboardEvent, lane: number) {
    const week = active?.lane === lane ? active.week : last;
    const target = {
      ArrowLeft: { lane, week: Math.max(week - 1, 0) },
      ArrowRight: { lane, week: Math.min(week + 1, last) },
      Home: { lane, week: 0 },
      End: { lane, week: last },
      ArrowUp: { lane: Math.max(lane - 1, 0), week },
      ArrowDown: { lane: Math.min(lane + 1, lanes.length - 1), week },
    }[event.key];
    if (event.key === "Escape") close();
    if (!target) return;
    event.preventDefault();
    if (target.lane !== lane) {
      setTabStop(target.lane);
      boxes.current[target.lane]?.focus();
    }
    open(target.lane, target.week);
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: a chart is not a fieldset; "group" keeps the focusable lanes exposed
    <div
      ref={root}
      role="group"
      aria-label="Each Topic's share of weekly Attempts"
      className="flex flex-col text-12 text-gray-10 tabular-nums"
      onMouseLeave={close}
    >
      {lanes.map((lane, index) => {
        const color = tintColor(lane.topic.hue, "line");
        const touched = lane.weeks.some((week) => week.count);
        const dot = active?.lane === index ? active.week : null;
        return (
          <div key={lane.topic.id} className="flex h-8 items-end gap-3">
            <span
              className={cn(
                "w-col-sm shrink-0 truncate pb-1 text-gray-11",
                !touched && "text-gray-9",
              )}
              aria-hidden="true"
            >
              {lane.topic.name}
            </span>
            <div
              ref={(element) => {
                boxes.current[index] = element;
              }}
              role="img"
              aria-label={laneLabel(lane, weeks, dot)}
              tabIndex={index === tabStop ? 0 : -1}
              className="relative h-full flex-1 rounded-control"
              // A click or tap does nothing special: no focus from the pointer.
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={(event) => onMouseMove(event, index)}
              onFocus={() => {
                setTabStop(index);
                if (active?.lane !== index) open(index, active?.week ?? last);
              }}
              onBlur={(event) => {
                if (!root.current?.contains(event.relatedTarget)) close();
              }}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              <svg
                viewBox={`0 0 ${SIZE} ${SIZE}`}
                preserveAspectRatio="none"
                className="absolute inset-0 size-full overflow-visible"
                fill="none"
                aria-hidden="true"
              >
                <line
                  x1={0}
                  x2={SIZE}
                  y1={SIZE}
                  y2={SIZE}
                  stroke="var(--gray-6)"
                  vectorEffect="non-scaling-stroke"
                />
                {touched ? (
                  <>
                    <path
                      d={shapes[index].area}
                      fill={tintColor(lane.topic.hue)}
                      fillOpacity={0.3}
                    />
                    <path
                      d={shapes[index].line}
                      stroke={color}
                      strokeWidth={1.5}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </>
                ) : null}
              </svg>
              {dot === null ? null : (
                <span
                  className="-translate-x-1/2 -translate-y-1/2 absolute size-2 rounded-full ring-2 ring-gray-1"
                  style={{
                    left: `${x(dot)}%`,
                    top: `${y(lane.weeks[dot].share)}%`,
                    background: touched ? color : "var(--gray-9)",
                  }}
                  aria-hidden="true"
                />
              )}
            </div>
          </div>
        );
      })}
      <div className="flex h-6 shrink-0 gap-3" aria-hidden="true">
        <span className="w-col-sm shrink-0" />
        <div className="relative flex-1">
          {ticks.map(({ label, at }, index) => (
            <span
              key={`${label} ${at}`}
              className={cn(
                "-translate-x-1/2 absolute bottom-0",
                ticks.length > PHONE_TICKS && index % 2 === 1 && "max-sm:hidden",
              )}
              style={{ left: `${at * 100}%` }}
            >
              {label}
            </span>
          ))}
        </div>
      </div>
      {node}
    </div>
  );
}
