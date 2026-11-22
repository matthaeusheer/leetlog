import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { Markdown } from "@/components/ui/markdown";
import type { LinkedEntity } from "@/features/links/queries";
import type { Pattern } from "@/lib/types";
import { topicLinks } from "./topics";

/** A pattern at full length: rule up front, then why, example, trap and links. */
export function PatternCard({ pattern, links }: { pattern: Pattern; links: LinkedEntity[] }) {
  const topics = topicLinks(links);
  const templates = links.filter((link) => link.kind === "template");
  const problems = links
    .filter((link) => link.kind === "problem")
    .sort((a, b) => (a.number ?? 1e9) - (b.number ?? 1e9));

  return (
    <article className="mb-4 flex break-inside-avoid flex-col gap-3 rounded-card border border-gray-6 p-4">
      <header className="flex flex-col gap-2">
        <h3 className="font-semibold text-16 tracking-tight">
          <Link prefetch={false} href={`/patterns/${pattern.id}`} className="hover:underline">
            {pattern.title}
          </Link>
        </h3>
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

      {templates.length || problems.length ? (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 border-gray-4 border-t pt-3 text-13">
          {templates.map((template) => (
            <li key={template.id}>
              <Link
                prefetch={false}
                href={`/templates/${template.slug ?? template.id}`}
                className="text-gray-12 hover:underline"
              >
                {template.title}
              </Link>
            </li>
          ))}
          {problems.map((problem) => (
            <li key={problem.id}>
              <Link
                prefetch={false}
                href={`/tracker?problem=${problem.id}`}
                className="text-gray-12 hover:underline"
              >
                {problem.number ? (
                  <span className="mr-1 font-mono text-12 text-gray-10 tabular-nums">
                    {problem.number}
                  </span>
                ) : null}
                {problem.title}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
