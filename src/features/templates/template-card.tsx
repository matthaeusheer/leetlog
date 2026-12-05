"use client";

import { useId, useState } from "react";
import { Chip } from "@/components/ui/chip";
import { CodeBlock } from "@/components/ui/code-block";
import { Markdown } from "@/components/ui/markdown";
import { EntryTitle } from "@/features/knowledge/entry-title";
import { ShowMore } from "@/features/knowledge/show-more";
import { isUntouched, LibraryOriginal } from "@/features/library/library-original";
import { CardLinks } from "@/features/links/card-links";
import type { Topic } from "@/lib/types";
import type { TemplateEntry } from "./queries";

/** Lines of the first example shown on a closed card. */
const CODE_LINES = 12;

/**
 * A template at a glance: signals, the start of its main example and complexity. Everything else
 * (the whole example, further examples, data structures, variations, pitfalls) is one click away,
 * in place.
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
  const [first, ...others] = template.examples;
  const longCode = (first?.code.split("\n").length ?? 0) > CODE_LINES;
  const hidden = [
    longCode || others.length ? "code" : null,
    template.data_structures ? "data structures" : null,
    template.variations ? "variations" : null,
    template.pitfalls ? "pitfalls" : null,
  ].filter(Boolean);
  return (
    <article className="mb-4 flex scroll-m-4 break-inside-avoid flex-col gap-4 rounded-card border border-gray-6 p-4">
      {/* Badges on their own row, as on pattern cards: beside the title they ran over it. */}
      <header className="flex flex-col gap-2">
        <EntryTitle kind="template" id={template.id} title={template.name} onOpen={onOpen} />
        {topic || isUntouched(template) ? (
          <div className="flex flex-wrap gap-1">
            {topic ? <Chip tint={topic.hue}>{topic.name}</Chip> : null}
            {isUntouched(template) ? <LibraryOriginal /> : null}
          </div>
        ) : null}
      </header>

      <div id={bodyId} className="flex flex-col gap-4 empty:hidden">
        <Section label="Signals" body={template.signals} />
        {expanded ? <Section label="Data structures" body={template.data_structures} /> : null}

        {first ? (
          <CodeBlock
            code={first.code}
            language={first.language}
            title={first.title}
            // The start of it; Copy still copies all of it.
            className={expanded || !longCode ? undefined : "max-h-popover"}
          />
        ) : null}
        {expanded
          ? others.map((example) => (
              <CodeBlock
                key={example.id}
                code={example.code}
                language={example.language}
                title={example.title}
              />
            ))
          : null}

        {template.time_complexity || template.space_complexity ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Section label="Time Complexity" body={template.time_complexity} />
            <Section label="Space Complexity" body={template.space_complexity} />
          </div>
        ) : null}

        {expanded ? <Section label="Variations" body={template.variations} /> : null}
        {expanded ? <Section label="Pitfalls" body={template.pitfalls} /> : null}
      </div>

      {hidden.length ? (
        <ShowMore
          expanded={expanded}
          onToggle={setExpanded}
          controls={bodyId}
          what={template.name}
          hint={hidden.join(", ")}
        />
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
