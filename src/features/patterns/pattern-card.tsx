"use client";

import { useId, useState } from "react";
import { Chip } from "@/components/ui/chip";
import { Markdown } from "@/components/ui/markdown";
import { EntryTitle } from "@/features/knowledge/entry-title";
import { ShowMore } from "@/features/knowledge/show-more";
import { isUntouched, LibraryOriginal } from "@/features/library/library-original";
import { CardLinks } from "@/features/links/card-links";
import type { LinkedEntity } from "@/features/links/queries";
import type { Pattern } from "@/lib/types";
import { topicLinks } from "./topics";

/** A pattern: its rule and trap up front; why and example one click away, in place. */
export function PatternCard({
  pattern,
  links,
  onOpen,
}: {
  pattern: Pattern;
  links: LinkedEntity[];
  onOpen: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const bodyId = useId();
  const topics = topicLinks(links);
  const details = (
    [
      ["Why", pattern.why],
      ["Example", pattern.example],
    ] as const
  ).filter(([, body]) => body);

  return (
    <article className="mb-4 flex scroll-m-4 break-inside-avoid flex-col gap-3 rounded-card border border-line p-4">
      <header className="flex flex-col gap-2">
        <EntryTitle kind="pattern" id={pattern.id} title={pattern.title} onOpen={onOpen} />
        {topics.length || isUntouched(pattern) ? (
          <div className="flex flex-wrap gap-1">
            {topics.map((topic) => (
              <Chip key={topic.id} tint={topic.tint ?? null}>
                {topic.title}
              </Chip>
            ))}
            {isUntouched(pattern) ? <LibraryOriginal /> : null}
          </div>
        ) : null}
      </header>

      <div className="rounded-control bg-surface px-3 py-2">
        <Markdown className="text-14">{pattern.rule}</Markdown>
      </div>

      {pattern.trap ? (
        <div className="flex flex-col gap-1">
          <span className="font-medium text-12 text-fg-muted">Trap</span>
          <Markdown className="text-13">{pattern.trap}</Markdown>
        </div>
      ) : null}

      {expanded ? (
        <div id={bodyId} className="flex flex-col gap-3">
          {details.map(([label, body]) => (
            <div key={label} className="flex flex-col gap-1">
              <span className="font-medium text-12 text-fg-muted">{label}</span>
              <Markdown className="text-13">{body as string}</Markdown>
            </div>
          ))}
        </div>
      ) : null}
      {details.length ? (
        <ShowMore
          expanded={expanded}
          onToggle={setExpanded}
          controls={bodyId}
          what={pattern.title}
          hint={details.map(([label]) => label.toLowerCase()).join(", ")}
        />
      ) : null}

      {/* Topics are the badges above. */}
      <CardLinks links={links} hide={["topic"]} />
    </article>
  );
}
