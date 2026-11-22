import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { CodeBlock } from "@/components/ui/code-block";
import { Markdown } from "@/components/ui/markdown";
import type { Topic } from "@/lib/types";
import type { TemplateCardData } from "./queries";

/**
 * A template at a glance: signals, the main code example, complexity,
 * pitfalls and linked problems. Variations and further examples live on
 * the template page.
 */
export function TemplateCard({
  template,
  topic,
}: {
  template: TemplateCardData;
  topic: Topic | null;
}) {
  const [first, ...more] = template.examples;
  return (
    <article className="mb-4 flex break-inside-avoid flex-col gap-4 rounded-card border border-gray-6 p-4">
      <header className="flex items-start justify-between gap-3">
        <h2 className="font-semibold text-16 tracking-tight">
          <Link prefetch={false} href={`/templates/${template.slug}`} className="hover:underline">
            {template.name}
          </Link>
        </h2>
        {topic ? <Chip tint={topic.hue}>{topic.name}</Chip> : null}
      </header>

      {template.signals ? <Section label="Signals" body={template.signals} /> : null}

      {first ? (
        <div className="flex flex-col gap-2">
          <CodeBlock code={first.code} language={first.language} title={first.title} />
          {more.length ? (
            <Link
              prefetch={false}
              href={`/templates/${template.slug}`}
              className="text-12 text-gray-11 hover:text-gray-12"
            >
              +{more.length} more example{more.length === 1 ? "" : "s"}
            </Link>
          ) : null}
        </div>
      ) : null}

      {template.time_complexity || template.space_complexity ? (
        <dl className="grid grid-cols-1 gap-2 text-13 sm:grid-cols-2">
          {template.time_complexity ? (
            <div className="flex flex-col gap-1">
              <dt className="font-medium text-12 text-gray-11">Time</dt>
              <dd>
                <Markdown className="text-13">{template.time_complexity}</Markdown>
              </dd>
            </div>
          ) : null}
          {template.space_complexity ? (
            <div className="flex flex-col gap-1">
              <dt className="font-medium text-12 text-gray-11">Space</dt>
              <dd>
                <Markdown className="text-13">{template.space_complexity}</Markdown>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {template.pitfalls ? <Section label="Pitfalls" body={template.pitfalls} /> : null}

      {template.problems.length ? (
        <div className="flex flex-col gap-1">
          <span className="font-medium text-12 text-gray-11">Problems</span>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-13">
            {template.problems.map((problem) => (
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
                  {problem.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}

function Section({ label, body }: { label: string; body: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-medium text-12 text-gray-11">{label}</span>
      <Markdown className="text-13">{body}</Markdown>
    </div>
  );
}
