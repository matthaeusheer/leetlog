"use client";

import Link from "next/link";
import { hueVar } from "@/lib/hues";
import { useChartTooltip } from "./chart-tooltip";
import type { TopicCoverage as Topic } from "./queries";

/** One bar per topic (NeetCode order): clean | assisted | remaining. */
export function TopicCoverage({ topics }: { topics: Topic[] }) {
  const { containerRef, show, hide, node } = useChartTooltip();
  const visible = topics.filter((topic) => topic.total > 0);
  if (!visible.length) {
    return (
      <p className="text-13 text-gray-11">
        Log attempts (or run <code className="font-mono">pnpm seed:neetcode</code>) to see coverage
        per topic.
      </p>
    );
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hides the hover tooltip; each row is a link with visible counts
    <div ref={containerRef} className="relative flex flex-col gap-2" onMouseLeave={hide}>
      <div className="flex items-center gap-3 pb-1 text-12 text-gray-11">
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-chip bg-gray-11" aria-hidden="true" /> Clean
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-chip bg-gray-11 opacity-40" aria-hidden="true" /> With
          help
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-chip bg-gray-4" aria-hidden="true" /> Remaining
        </span>
      </div>
      {visible.map((topic) => {
        const remaining = topic.total - topic.clean - topic.assisted;
        const pct = (value: number) => `${(value / topic.total) * 100}%`;
        return (
          <Link
            key={topic.id}
            href={`/tracker?topic=${topic.id}`}
            className="group grid grid-cols-1 items-center gap-1 sm:grid-cols-3 sm:gap-3"
            onMouseMove={(event) =>
              show(
                event,
                <span className="tabular-nums">
                  {topic.name}: {topic.clean} clean · {topic.assisted} with help · {remaining}{" "}
                  remaining
                </span>,
              )
            }
          >
            <span className="flex items-center gap-2 truncate text-13 text-gray-12">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: hueVar(topic.hue) }}
                aria-hidden="true"
              />
              {topic.name}
            </span>
            <span className="flex items-center gap-2 sm:col-span-2">
              <span className="flex h-2 flex-1 gap-px overflow-hidden rounded-chip">
                {topic.clean ? (
                  <span
                    className="h-full rounded-chip"
                    style={{ width: pct(topic.clean), background: hueVar(topic.hue) }}
                  />
                ) : null}
                {topic.assisted ? (
                  <span
                    className="h-full rounded-chip opacity-40"
                    style={{ width: pct(topic.assisted), background: hueVar(topic.hue) }}
                  />
                ) : null}
                {remaining ? <span className="h-full flex-1 rounded-chip bg-gray-4" /> : null}
              </span>
              <span className="w-12 text-right text-12 text-gray-11 tabular-nums">
                {topic.clean + topic.assisted}/{topic.total}
              </span>
            </span>
          </Link>
        );
      })}
      {node}
    </div>
  );
}
