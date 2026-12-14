"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import type { Report } from "@/lib/assessment/report";
import { cn } from "@/lib/cn";
import { difficultyTint } from "@/lib/enums";
import type { Tint } from "@/lib/tints";
import { requestAssessment } from "./actions";
import type { AssessmentCardData } from "./queries";
import { planBlocks, topicGroups, updateStatus } from "./view";

const REFRESH_MS = 10_000;

/** One part of the Assessment: its name in a left column from `sm`, above it on a phone. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2 border-line-subtle border-t py-4 sm:grid-cols-assessment sm:gap-6">
      <h3 className="font-medium text-13 text-fg">{title}</h3>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** A Topic as everywhere else: its chip in the user's tint (neutral when the user has none). */
function TopicChip({ name, hues }: { name: string; hues: ReadonlyMap<string, Tint> }) {
  return (
    <Chip className="shrink-0" tint={hues.get(name) ?? null}>
      {name}
    </Chip>
  );
}

function ProblemList({
  problems,
  problemUrls,
}: {
  problems: Report["next"];
  problemUrls: Record<number, string>;
}) {
  return (
    <ol className="flex flex-col gap-3">
      {problems.map((problem) => (
        <li
          key={problem.number}
          className="grid grid-cols-assessment-problem items-baseline gap-x-3"
        >
          <span className="text-right text-fg-muted tabular-nums">{problem.number}</span>
          <span className="flex min-w-0 flex-col">
            <a
              href={problemUrls[problem.number]}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-fg hover:underline"
            >
              {problem.name}
            </a>
            <span className="text-fg-muted">{problem.why}</span>
          </span>
          <Chip
            appearance="text"
            tint={difficultyTint[problem.difficulty]}
            className="justify-self-end"
          >
            {problem.difficulty}
          </Chip>
        </li>
      ))}
    </ol>
  );
}

/** The Plan: each Focus Topic with its Next problems under it, then the problems outside focus. */
function Plan({
  report,
  hues,
  problemUrls,
}: {
  report: Report;
  hues: ReadonlyMap<string, Tint>;
  problemUrls: Record<number, string>;
}) {
  const blocks = planBlocks(report.focus, report.next);
  const labelled = report.focus.length > 0;
  return (
    <div className="flex flex-col gap-5">
      {blocks.map((block) => (
        <div key={block.focus?.topic ?? "also"} className="flex flex-col gap-2">
          {block.focus ? (
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <TopicChip name={block.focus.topic} hues={hues} />
              <span className="text-fg-muted">{block.focus.why}</span>
            </p>
          ) : labelled ? (
            <p className="text-fg-muted">Also</p>
          ) : null}
          {block.problems.length > 0 ? (
            <div className={cn(labelled && "border-line-subtle border-l pl-3")}>
              <ProblemList problems={block.problems} problemUrls={problemUrls} />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** Topics by standing: the standing once, beside its first row from `sm`, above its rows on a phone. */
function Topics({ report, hues }: { report: Report; hues: ReadonlyMap<string, Tint> }) {
  return (
    <div className="flex flex-col gap-4">
      {topicGroups(report.topics).map((group) => (
        <div
          key={group.standing}
          className="grid items-start gap-x-3 gap-y-2 sm:grid-cols-assessment-topic"
        >
          <span className="flex h-5 items-center text-12 text-fg-muted">{group.label}</span>
          {group.standing === "untouched" ? (
            <div className="flex flex-wrap gap-2">
              {group.topics.map((topic) => (
                <TopicChip key={topic.topic} name={topic.topic} hues={hues} />
              ))}
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {group.topics.map((topic) => (
                <li
                  key={topic.topic}
                  className="flex flex-wrap items-baseline gap-x-3 sm:grid sm:grid-cols-assessment-topic-row"
                >
                  <span className="min-w-0">
                    <TopicChip name={topic.topic} hues={hues} />
                  </span>
                  <span className="text-fg-muted">{topic.note}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function ReportView({
  report,
  hues,
  problemUrls,
}: {
  report: Report;
  hues: ReadonlyMap<string, Tint>;
  problemUrls: Record<number, string>;
}) {
  return (
    <div className="flex flex-col text-13">
      <p className="max-w-prose pb-4 text-15 text-fg">{report.summary}</p>
      <Section title="Plan">
        <Plan report={report} hues={hues} problemUrls={problemUrls} />
      </Section>
      {report.topics.length > 0 ? (
        <Section title="Topics">
          <Topics report={report} hues={hues} />
        </Section>
      ) : null}
      {report.changes.length > 0 ? (
        <Section title="Since last time">
          <ul className="flex flex-col gap-1 text-fg-muted">
            {report.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}

/** The Assessment card (ADR 0023): the newest done Assessment and Update. Assessment users only. */
export function AssessmentCard({
  data,
  hues,
}: {
  data: AssessmentCardData;
  hues: ReadonlyMap<string, Tint>;
}) {
  const router = useRouter();
  const [requesting, startRequest] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { state } = data;
  const { pending, notice } = updateStatus(state, new Date(data.now));
  const waiting = pending !== null;

  // The worker answers within minutes; the page asks for news until it has.
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => router.refresh(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [waiting, router]);

  // A refusal belongs to the click that caused it: news from the server replaces it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on each server render
  useEffect(() => setError(null), [data.now]);

  function update() {
    setError(null);
    startRequest(async () => {
      const result = await requestAssessment();
      if (!result.ok) setError(result.error);
    });
  }

  const busy = requesting || waiting;
  // One red line: the last click's refusal, else why the last Update brought nothing.
  const message = error ?? (busy ? null : notice);
  const latest = state.latest;

  return (
    <Card>
      <CardHeader
        title={
          <>
            Assessment
            {data.date ? (
              <span className="ml-3 font-normal text-12 text-fg-muted tabular-nums">
                Last updated {data.date}
              </span>
            ) : null}
          </>
        }
        action={
          <div className="flex items-center gap-3">
            {waiting && data.requestedAt ? (
              <span className="text-13 text-fg-muted tabular-nums">since {data.requestedAt}</span>
            ) : null}
            <Button size="sm" onClick={update} disabled={busy} aria-busy={busy}>
              {busy ? "Updating…" : "Update"}
            </Button>
          </div>
        }
      />
      {message || latest || data.goalChanged ? (
        <div className="flex flex-col gap-4 px-4 pb-4">
          {message ? (
            <p role="alert" className="text-13 text-danger">
              {message}
            </p>
          ) : null}
          {data.goalChanged && !busy ? (
            <p className="text-13 text-fg-muted">Your goal changed since. Update to plan for it.</p>
          ) : null}
          {latest ? (
            <div key={latest.id} className="animate-fade-in">
              {latest.report ? (
                <ReportView report={latest.report} hues={hues} problemUrls={data.problemUrls} />
              ) : (
                <p className="text-14 text-fg-muted">This Assessment can't be shown.</p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
