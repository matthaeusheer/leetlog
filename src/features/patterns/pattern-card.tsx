"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { Markdown } from "@/components/ui/markdown";
import { LinksPanel } from "@/features/links/links-panel";
import type { LinkedEntity } from "@/features/links/queries";
import { cn } from "@/lib/cn";
import type { Pattern } from "@/lib/types";

/** Title + rule; expands to Why / Example / Trap / Links. */
export function PatternCard({ pattern, links }: { pattern: Pattern; links: LinkedEntity[] }) {
  const [open, setOpen] = useState(false);
  const topics = links.filter((link) => link.kind === "topic");
  const bodyId = `pattern-${pattern.id}`;

  return (
    <article className="flex flex-col rounded-card border border-gray-6 bg-gray-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
        className="flex flex-col gap-2 p-4 text-left"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-medium text-14">{pattern.title}</h2>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-gray-9 transition-transform duration-150 ease-out",
              open && "rotate-180",
            )}
            strokeWidth={1.5}
          />
        </div>
        <Markdown className="text-13 text-gray-11">{pattern.rule}</Markdown>
        {topics.length ? (
          <div className="flex flex-wrap gap-1">
            {topics.map((topic) => (
              <Chip key={topic.id} tint={topic.tint ?? null}>
                {topic.title}
              </Chip>
            ))}
          </div>
        ) : null}
      </button>
      {open ? (
        <div id={bodyId} className="flex animate-fade-in flex-col gap-4 border-gray-6 border-t p-4">
          {(
            [
              ["Why", pattern.why],
              ["Example", pattern.example],
              ["Trap", pattern.trap],
            ] as const
          ).map(([label, body]) =>
            body ? (
              <div key={label} className="flex flex-col gap-1">
                <h3 className="font-medium text-12 text-gray-11">{label}</h3>
                <Markdown className="text-13">{body}</Markdown>
              </div>
            ) : null,
          )}
          <LinksPanel
            self={{ kind: "pattern", id: pattern.id }}
            links={links.filter((link) => link.kind !== "topic")}
            title="Links"
          />
          <Link
            href={`/patterns/${pattern.id}`}
            className="text-13 text-accent-text hover:underline"
          >
            Open pattern
          </Link>
        </div>
      ) : null}
    </article>
  );
}
