"use client";

import { useId, useState } from "react";
import { Chip } from "@/components/ui/chip";
import { CodeBlock } from "@/components/ui/code-block";
import { Markdown } from "@/components/ui/markdown";
import { EntryTitle } from "@/features/knowledge/entry-title";
import { CardLinks } from "@/features/links/card-links";
import type { Topic } from "@/lib/types";
import type { TemplateEntry } from "./queries";

/**
 * A template at a glance: signals, the main code example, complexity, pitfalls and links. Data
 * structures, variations and further examples are one click away, in place.
 */
export function TemplateCard({
  template,
  topic,
  onOpen,
}: {
  template: TemplateEntry;
  topic: Topic | null;
  onOpen: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const bodyId = useId();
  const examples = expanded ? template.examples : template.examples.slice(0, 1);
  const hasMore = Boolean(
    template.data_structures || template.variations || template.examples.length > 1,
  );
  return (
    <article className="mb-4 flex scroll-m-4 break-inside-avoid flex-col gap-4 rounded-card border border-gray-6 p-4">
      <header className="flex items-start justify-between gap-3">
        <EntryTitle kind="template" id={template.id} title={template.name} onOpen={onOpen} />
        {topic ? (
          <Chip tint={topic.hue} className="shrink-0">
            {topic.name}
          </Chip>
        ) : null}
      </header>

      <div id={bodyId} className="flex flex-col gap-4 empty:hidden">
        <Section label="Signals" body={template.signals} />
        {expanded ? <Section label="Data structures" body={template.data_structures} /> : null}

        {examples.map((example) => (
          <CodeBlock
            key={example.id}
            code={example.code}
            language={example.language}
            title={example.title}
          />
        ))}

        {template.time_complexity || template.space_complexity ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Section label="Time" body={template.time_complexity} />
            <Section label="Space" body={template.space_complexity} />
          </div>
        ) : null}

        {expanded ? <Section label="Variations" body={template.variations} /> : null}
        <Section label="Pitfalls" body={template.pitfalls} />
      </div>

      {hasMore ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={(event) => {
            setExpanded(!expanded);
            // The columns reflow with the card's height: keep the card that was clicked in view.
            const card = event.currentTarget.closest("article");
            requestAnimationFrame(() => card?.scrollIntoView({ block: "nearest" }));
          }}
          className="self-start rounded-chip text-13 text-gray-11 hover:text-gray-12 hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
          <span className="sr-only"> of {template.name}</span>
        </button>
      ) : null}

      <CardLinks links={template.links} />
    </article>
  );
}

function Section({ label, body }: { label: string; body: string | null }) {
  if (!body) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="font-medium text-12 text-gray-11">{label}</span>
      <Markdown className="text-13">{body}</Markdown>
    </div>
  );
}
