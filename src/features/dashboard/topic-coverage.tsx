"use client";

import Link from "next/link";
import { tintStyle } from "@/lib/tints";
import { useChartTooltip } from "./chart-tooltip";
import type { TopicCoverage as Topic } from "./queries";

/** One bar per topic (NeetCode order): solved alone | with help | remaining. */
export function TopicCoverage({ topics }: { topics: Topic[] }) {
  const { show, hide, node } = useChartTooltip();
  const visible = topics.filter((topic) => topic.total > 0);
  if (!visible.length) {
    return <p className="text-13 text-gray-11">No problems yet.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: hides the hover tooltip; each row is a link with visible counts */}
      <div className="flex flex-col gap-2" onMouseLeave={hide}>
        {visible.map((topic) => {
          const remaining = topic.total - topic.clean - topic.assisted;
          const pct = (value: number) => `${(value / topic.total) * 100}%`;
          return (
            <Link
              prefetch={false}
              key={topic.id}
              href={`/tracker?topic=${topic.id}`}
              style={tintStyle(topic.hue)}
              className="grid grid-cols-1 items-center gap-1 rounded-control sm:grid-cols-3 sm:gap-4"
              onMouseMove={(event) =>
                show(
                  event,
                  <span className="tabular-nums">
                    {topic.name}: {topic.clean} alone · {topic.assisted} with help · {remaining} to
                    go
                  </span>,
                )
              }
            >
              <span className="truncate text-13 text-gray-12">{topic.name}</span>
              <span className="flex items-center gap-3 sm:col-span-2">
                <span className="tint-track flex h-2 flex-1 overflow-hidden rounded-full">
                  <span className="tint-solid h-full" style={{ width: pct(topic.clean) }} />
                  <span
                    className="tint-solid h-full opacity-45"
                    style={{ width: pct(topic.assisted) }}
                  />
                </span>
                <span className="w-12 text-right text-12 text-gray-11 tabular-nums">
                  {topic.clean + topic.assisted}/{topic.total}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
      <div className="flex items-center gap-4 text-12 text-gray-10" style={tintStyle(null)}>
        <span className="flex items-center gap-1">
          <span className="tint-solid h-2 w-3 rounded-full bg-gray-11" /> Alone
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-full bg-gray-11 opacity-45" /> With help
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-full bg-gray-5" /> Remaining
        </span>
      </div>
      {node}
    </div>
  );
}
