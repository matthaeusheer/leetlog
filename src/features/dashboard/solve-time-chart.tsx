"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatDayOrdinal } from "@/lib/dates";
import { type Difficulty, difficultyTint } from "@/lib/enums";
import {
  minuteTicks,
  monthTicks,
  type SolveTimeTrend,
  type TrendBucket,
  type TrendPoint,
  type TrendSeries,
  trendCeiling,
  trendShape,
} from "@/lib/solve-time";
import { tintColor } from "@/lib/tints";
import { useChartTooltip } from "./chart-tooltip";

/** The drawing is 100 x 100 and stretches to the box; strokes keep their width. */
const SIZE = 100;

/** Second channel beside the colour (docs/design.md): the ski-run order. */
const SHAPE: Record<Difficulty, React.ReactNode> = {
  Easy: <circle r={4} />,
  Medium: <rect x={-3.5} y={-3.5} width={7} height={7} rx={1} />,
  Hard: <rect x={-3.5} y={-3.5} width={7} height={7} rx={1} transform="rotate(45)" />,
};

function Marker({ difficulty, ring = "none" }: { difficulty: Difficulty; ring?: string }) {
  return (
    <svg
      viewBox="-8 -8 16 16"
      className="block size-4"
      fill={tintColor(difficultyTint[difficulty], "line")}
      stroke={ring}
      strokeWidth={4}
      paintOrder="stroke"
      aria-hidden="true"
    >
      {SHAPE[difficulty]}
    </svg>
  );
}

const minutes = (value: number) => `${Math.round(value)} min`;
const range = (point: TrendPoint) => `${Math.round(point.low)}–${Math.round(point.high)}`;
const dates = (bucket: TrendBucket) =>
  `${formatDayOrdinal(bucket.from)} – ${formatDayOrdinal(bucket.to)}`;

/** Hardest first, like the lines from top to bottom. */
function solvedIn(series: TrendSeries[], index: number) {
  return series
    .flatMap(({ difficulty, points }) => {
      const point = points[index];
      return point ? [{ difficulty, point }] : [];
    })
    .reverse();
}

function bucketLabel(trend: SolveTimeTrend, index: number) {
  const values = solvedIn(trend.series, index).map(
    ({ difficulty, point }) =>
      `${difficulty} ${minutes(point.median)}${point.count > 1 ? `, mostly ${range(point)}` : ""}`,
  );
  return `${dates(trend.buckets[index])}: ${values.join("; ") || "no solves"}`;
}

function BucketValues({ trend, index }: { trend: SolveTimeTrend; index: number }) {
  return (
    <div className="flex flex-col gap-1 py-1 tabular-nums">
      <span>{dates(trend.buckets[index])}</span>
      {solvedIn(trend.series, index).map(({ difficulty, point }) => (
        <span key={difficulty} className="flex items-center gap-2">
          <Marker difficulty={difficulty} />
          <span className="flex-1">{difficulty}</span>
          <span className="font-medium">{minutes(point.median)}</span>
          <span className="w-12 text-right opacity-60">{point.count > 1 ? range(point) : ""}</span>
        </span>
      ))}
    </div>
  );
}

/** Median solve time per difficulty in two-week buckets, 10th to 90th percentile behind it. */
export function SolveTimeChart({ trend }: { trend: SolveTimeTrend }) {
  const { buckets, series } = trend;
  const last = buckets.length - 1;
  const [active, setActive] = useState<number | null>(null);
  const [tabStop, setTabStop] = useState(last);
  const columns = useRef<(HTMLDivElement | null)[]>([]);
  const clip = useId();
  const root = useRef<HTMLDivElement>(null);
  const { show, hide, node } = useChartTooltip();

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

  const ticks = minuteTicks(trendCeiling(series));
  const top = ticks[ticks.length - 1];
  const x = (index: number) => (index / last) * SIZE;
  const y = (value: number) => SIZE - (value / top) * SIZE;
  const lines = series.map(({ difficulty, points }) => ({
    difficulty,
    points,
    band: tintColor(difficultyTint[difficulty]),
    color: tintColor(difficultyTint[difficulty], "line"),
    ...trendShape(points, x, y),
  }));

  function open(event: React.MouseEvent | React.FocusEvent, index: number) {
    setActive(index);
    // Above the column, so it never covers the lines it explains.
    show(event, <BucketValues trend={trend} index={index} />, "target");
  }
  function close() {
    setActive(null);
    hide();
  }
  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const target = {
      ArrowLeft: Math.max(index - 1, 0),
      ArrowRight: Math.min(index + 1, last),
      Home: 0,
      End: last,
    }[event.key];
    if (event.key === "Escape") close();
    if (target === undefined) return;
    event.preventDefault();
    setTabStop(target);
    columns.current[target]?.focus();
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: a chart is not a fieldset; "group" keeps the focusable buckets exposed
    <div
      ref={root}
      role="group"
      aria-label="Median solve time per difficulty, last 14 weeks"
      className="flex h-full min-h-chart flex-col text-12 text-gray-10 tabular-nums"
      onMouseLeave={close}
    >
      {/* The one caption it has: without it the chart doesn't say what it measures. */}
      <p className="mb-2 shrink-0" aria-hidden="true">
        Median solve time
      </p>
      <div className="relative flex-1">
        {[0, ...ticks].map((tick) => (
          <div
            key={tick}
            className="-translate-y-1/2 absolute inset-x-0 flex h-4 items-center gap-2"
            style={{ top: `${y(tick)}%` }}
            aria-hidden="true"
          >
            <span className="w-8 shrink-0">{tick ? `${tick}m` : ""}</span>
            <span className="h-px flex-1 bg-gray-3" />
          </div>
        ))}
        <div className="absolute inset-y-0 right-2 left-12">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            fill="none"
            aria-hidden="true"
          >
            {/* Above the top gridline is clipped: an outlier stays in the hover box. */}
            <clipPath id={clip}>
              <rect x={-2} y={0} width={SIZE + 4} height={SIZE + 2} />
            </clipPath>
            {active === null ? null : (
              <line
                x1={x(active)}
                x2={x(active)}
                y1={0}
                y2={SIZE}
                stroke="var(--gray-10)"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <g clipPath={`url(#${clip})`}>
              {lines.map(({ difficulty, band: fill, stretches }) =>
                stretches.map(({ gap, band }) => (
                  <path
                    key={`${difficulty} ${band}`}
                    d={band}
                    fill={fill}
                    fillOpacity={gap ? 0.09 : 0.15}
                  />
                )),
              )}
              {lines.map(({ difficulty, color, stretches }) =>
                stretches.map(({ gap, line }) => (
                  <path
                    key={`${difficulty} ${line}`}
                    d={line}
                    stroke={color}
                    strokeWidth={gap ? 1 : 2}
                    strokeOpacity={gap ? 0.5 : 1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                )),
              )}
            </g>
          </svg>
          {lines.map(({ difficulty, points, markers }) =>
            points.map((point, index) =>
              point && (index === active || markers.includes(index)) ? (
                <span
                  key={`${difficulty} ${buckets[index].from}`}
                  className="-translate-x-1/2 -translate-y-1/2 absolute"
                  style={{ left: `${x(index)}%`, top: `${Math.max(y(point.median), 0)}%` }}
                >
                  <Marker difficulty={difficulty} ring="var(--gray-1)" />
                </span>
              ) : null,
            ),
          )}
          {buckets.map((bucket, index) => (
            <div
              key={bucket.from}
              ref={(element) => {
                columns.current[index] = element;
              }}
              role="img"
              aria-label={bucketLabel(trend, index)}
              tabIndex={index === tabStop ? 0 : -1}
              className="absolute inset-y-0 rounded-control"
              style={{
                left: `${Math.max(x(index - 0.5), 0)}%`,
                right: `${SIZE - Math.min(x(index + 0.5), SIZE)}%`,
              }}
              // A click or tap does nothing special: no focus from the pointer.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={(event) => {
                if (solvedIn(series, index).length) open(event, index);
                else close();
              }}
              onFocus={(event) => {
                setTabStop(index);
                if (solvedIn(series, index).length) open(event, index);
                else {
                  hide();
                  setActive(index);
                }
              }}
              onBlur={close}
              onKeyDown={(event) => onKeyDown(event, index)}
            />
          ))}
        </div>
      </div>
      <div className="relative mr-2 ml-12 h-6 shrink-0" aria-hidden="true">
        {monthTicks(buckets).map(({ label, at }) => (
          <span
            key={label}
            className="-translate-x-1/2 absolute bottom-0"
            style={{ left: `${at * 100}%` }}
          >
            {label}
          </span>
        ))}
      </div>
      {node}
    </div>
  );
}
