"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useChartTooltip } from "@/features/dashboard/chart-tooltip";
import { cn } from "@/lib/cn";
import { formatDayOrdinal } from "@/lib/dates";
import { type Investment, investmentTicks, type Lane, type Week } from "@/lib/skills";
import { monotonePath } from "@/lib/solve-time";
import { tintColor } from "@/lib/tints";

/** The drawing is 100 x 100 per lane and stretches to the box; strokes keep their width. */
const SIZE = 100;
/** More month labels than this crowd a phone: every other one shows there. */
const PHONE_TICKS = 6;

type Active = { lane: number; week: number };

/** A week (or All time's longer bucket) with its year (docs/design.md Dates): ranges cross years. */
const dates = (week: Week) =>
  `${formatDayOrdinal(week.from)} – ${formatDayOrdinal(week.to)}, ${week.to.slice(0, 4)}`;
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
  const highest = Math.max(...lanes.flatMap((lane) => lane.weeks.map((week) => week.share ?? 0)));
  const x = (week: number) => (week / last) * SIZE;
  const y = (share: number) => SIZE - (highest ? share / highest : 0) * SIZE;
  // Weeks without any Attempt are empty, not zero: the curve bridges them. Before the first
  // and after the last week with Attempts, a dashed line at zero runs to the range's edges.
  const gradient = useId();
  const shapes = lanes.map((lane) => {
    const points = lane.weeks.flatMap(({ share }, index) =>
      share === null ? [] : [{ x: x(index), y: y(share) }],
    );
    if (!points.length) return null;
    if (points.length === 1) {
      // One week with Attempts: a short flat cap, half a week to each side.
      const half = SIZE / last / 2;
      const [{ x: at, y: top }] = points;
      points.splice(
        0,
        1,
        { x: Math.max(at - half, 0), y: top },
        { x: Math.min(at + half, SIZE), y: top },
      );
    }
    const line = monotonePath(points);
    const from = points[0].x;
    const to = points[points.length - 1].x;
    const area = `${line}L${to} ${SIZE}L${from} ${SIZE}Z`;
    const empty = [
      ...(from > 0 ? [`M0 ${SIZE}H${from}`] : []),
      ...(to < SIZE ? [`M${to} ${SIZE}H${SIZE}`] : []),
    ].join("");
    return { line, area, empty };
  });
  const ticks = investmentTicks(weeks);

  function open(lane: number, week: number) {
    setActive({ lane, week });
    const box = boxes.current[lane]?.getBoundingClientRect();
    const share = lanes[lane].weeks[week].share;
    // Tooltips only on data: an empty week has none (its label still says so).
    if (!box || share === null) {
      hide();
      return;
    }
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
        const shape = touched ? shapes[index] : null;
        const week = active?.lane === index ? active.week : null;
        const share = week === null ? null : lane.weeks[week].share;
        return (
          <div key={lane.topic.id} className="flex h-8 items-end gap-3">
            {/* Sized like a Speed cell (text-13, 1px padding), so names and numbers share a line. */}
            <span
              className={cn(
                "w-col-sm shrink-0 truncate pb-1 text-13 text-gray-11",
                !touched && "text-gray-9",
              )}
              aria-hidden="true"
            >
              <span className="inline-block py-px">{lane.topic.name}</span>
            </span>
            <div
              ref={(element) => {
                boxes.current[index] = element;
              }}
              role="img"
              aria-label={laneLabel(lane, weeks, week)}
              tabIndex={index === Math.min(tabStop, lanes.length - 1) ? 0 : -1}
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
                {shape ? (
                  <>
                    <defs>
                      {/* Strongest at the ridge, fading to the baseline. */}
                      <linearGradient id={`${gradient}-${index}`} x1={0} y1={0} x2={0} y2={1}>
                        <stop offset="0%" stopColor={tintColor(lane.topic.hue)} stopOpacity={0.5} />
                        <stop
                          offset="100%"
                          stopColor={tintColor(lane.topic.hue)}
                          stopOpacity={0.08}
                        />
                      </linearGradient>
                    </defs>
                    <path d={shape.area} fill={`url(#${gradient}-${index})`} />
                    {shape.empty ? (
                      <path
                        d={shape.empty}
                        stroke={color}
                        strokeOpacity={0.7}
                        strokeWidth={1.5}
                        strokeDasharray="3 3"
                        vectorEffect="non-scaling-stroke"
                      />
                    ) : null}
                    <path
                      d={shape.line}
                      stroke={color}
                      strokeWidth={1.5}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </>
                ) : null}
              </svg>
              {week === null || share === null ? null : (
                <span
                  className="-translate-x-1/2 -translate-y-1/2 absolute size-2 rounded-full ring-2 ring-gray-1"
                  style={{
                    left: `${x(week)}%`,
                    top: `${y(share)}%`,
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
