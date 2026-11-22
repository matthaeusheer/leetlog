import { Chip } from "@/components/ui/chip";
import { Markdown } from "@/components/ui/markdown";
import { EntryTitle } from "@/features/knowledge/entry-title";
import { CardLinks } from "@/features/links/card-links";
import type { LinkedEntity } from "@/features/links/queries";
import type { Pattern } from "@/lib/types";
import { topicLinks } from "./topics";

/** A pattern at full length: rule up front, then why, example, trap and links. */
export function PatternCard({
  pattern,
  links,
  onOpen,
}: {
  pattern: Pattern;
  links: LinkedEntity[];
  onOpen: (id: string) => void;
}) {
  const topics = topicLinks(links);

  return (
    <article className="mb-4 flex scroll-m-4 break-inside-avoid flex-col gap-3 rounded-card border border-gray-6 p-4">
      <header className="flex flex-col gap-2">
        <EntryTitle kind="pattern" id={pattern.id} title={pattern.title} onOpen={onOpen} />
        {topics.length ? (
          <div className="flex flex-wrap gap-1">
            {topics.map((topic) => (
              <Chip key={topic.id} tint={topic.tint ?? null}>
                {topic.title}
              </Chip>
            ))}
          </div>
        ) : null}
      </header>

      <div className="rounded-control bg-gray-2 px-3 py-2">
        <Markdown className="text-14">{pattern.rule}</Markdown>
      </div>

      {(
        [
          ["Why", pattern.why],
          ["Example", pattern.example],
          ["Trap", pattern.trap],
        ] as const
      ).map(([label, body]) =>
        body ? (
          <div key={label} className="flex flex-col gap-1">
            <span className="font-medium text-12 text-gray-11">{label}</span>
            <Markdown className="text-13">{body}</Markdown>
          </div>
        ) : null,
      )}

      {/* Topics are the badges above. */}
      <CardLinks links={links} hide={["topic"]} />
    </article>
  );
}
