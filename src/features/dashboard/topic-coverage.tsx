"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { tintStyle } from "@/lib/tints";
import type { TopicCoverage as Topic } from "./queries";

/** Below xl the card shows this many topics, then "Show all N". From xl it is height-matched with Recent. */
const SHOWN = 6;

/**
 * One bar per topic (NeetCode order): solved alone | with help | imported | remaining. Imported
 * Problems show the history but count as not solved: how they went is unknown. No hover box.
 */
export function TopicCoverage({ topics }: { topics: Topic[] }) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  if (!topics.length) {
    return <p className="text-13 text-gray-11">No topics yet.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <div id={listId} className="flex flex-col gap-2">
        {topics.map((topic, index) => {
          const imported = topic.imported;
          const remaining = topic.total - topic.clean - topic.assisted - imported;
          const pct = (value: number) => `${topic.total ? (value / topic.total) * 100 : 0}%`;
          return (
            <Link
              prefetch={false}
              key={topic.id}
              href={`/tracker?topic=${topic.id}`}
              style={tintStyle(topic.hue)}
              aria-label={`${topic.name} ${topic.clean + topic.assisted}/${topic.total}: ${topic.clean} alone, ${topic.assisted} with help, ${imported} imported, ${remaining} to go`}
              className={cn(
                "grid grid-cols-1 items-center gap-1 rounded-control sm:grid-cols-3 sm:gap-4",
                !expanded && index >= SHOWN && "max-xl:hidden",
              )}
            >
              <span className="truncate text-13 text-gray-12">{topic.name}</span>{" "}
              <span className="flex items-center gap-3 sm:col-span-2">
                <span className="tint-track flex h-2 flex-1 overflow-hidden rounded-full">
                  <span className="tint-solid h-full" style={{ width: pct(topic.clean) }} />
                  <span
                    className="tint-solid h-full opacity-45"
                    style={{ width: pct(topic.assisted) }}
                  />
                  <span className="h-full bg-gray-8" style={{ width: pct(imported) }} />
                </span>
                <span className="w-12 text-right text-12 text-gray-11 tabular-nums">
                  {topic.clean + topic.assisted}/{topic.total}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-1 whitespace-nowrap text-12 text-gray-10"
        style={tintStyle(null)}
      >
        <span className="flex items-center gap-1">
          <span className="tint-solid h-2 w-3 rounded-full bg-gray-11" /> Alone
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-full bg-gray-11 opacity-45" /> With help
        </span>
        {topics.some((topic) => topic.imported > 0) ? (
          <span className="flex items-center gap-1">
            <span className="h-2 w-3 rounded-full bg-gray-8" /> Imported
          </span>
        ) : null}
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-full bg-gray-5" /> Remaining
        </span>
      </div>
      {topics.length > SHOWN ? (
        <Button
          variant="ghost"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((value) => !value)}
          className="w-full xl:hidden"
        >
          {expanded ? "Show less" : `Show all ${topics.length}`}
        </Button>
      ) : null}
    </div>
  );
}
