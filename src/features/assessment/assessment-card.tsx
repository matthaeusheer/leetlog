"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import type { Report } from "@/lib/assessment/report";
import { difficultyTint } from "@/lib/enums";
import type { Tint } from "@/lib/tints";
import { requestAssessment } from "./actions";
import type { AssessmentCardData } from "./queries";
import { topicGroups, updateStatus } from "./view";

const REFRESH_MS = 10_000;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium text-12 text-gray-11">{title}</h3>
      {children}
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

/** A Topic chip and its text on one line; the text wraps beside the chip. */
function TopicLine({
  name,
  hues,
  children,
}: {
  name: string;
  hues: ReadonlyMap<string, Tint>;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-baseline gap-2">
      <TopicChip name={name} hues={hues} />
      <span className="text-gray-11">{children}</span>
    </li>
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
    <div className="grid gap-6 text-13 lg:grid-cols-2 lg:gap-x-8">
      <p className="max-w-prose text-14 text-gray-12 lg:col-span-2">{report.summary}</p>
      <div className="flex flex-col gap-6">
        {report.focus.length > 0 ? (
          <Section title="Focus">
            <ul className="flex flex-col gap-2">
              {report.focus.map((focus) => (
                <TopicLine key={focus.topic} name={focus.topic} hues={hues}>
                  {focus.why}
                </TopicLine>
              ))}
            </ul>
          </Section>
        ) : null}
        <Section title="Next problems">
          <ul className="flex flex-col gap-2">
            {report.next.map((problem) => (
              <li key={problem.number} className="flex flex-col">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <a
                    href={problemUrls[problem.number]}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-gray-12 hover:underline"
                  >
                    <span className="text-gray-11 tabular-nums">{problem.number}.</span>{" "}
                    {problem.name}
                  </a>
                  <Chip appearance="text" tint={difficultyTint[problem.difficulty]}>
                    {problem.difficulty}
                  </Chip>
                </span>
                <span className="text-gray-11">{problem.why}</span>
              </li>
            ))}
          </ul>
        </Section>
        {report.changes.length > 0 ? (
          <Section title="Since last time">
            <ul className="flex list-disc flex-col gap-1 pl-4 text-gray-11">
              {report.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </Section>
        ) : null}
      </div>
      {report.topics.length > 0 ? (
        <Section title="Topics">
          <div className="flex flex-col gap-3">
            {topicGroups(report.topics).map((group) => (
              <div key={group.standing} className="flex flex-col gap-1">
                <h4 className="text-12 text-gray-11">{group.label}</h4>
                <ul className="flex flex-col gap-1">
                  {group.topics.map((topic) => (
                    <TopicLine key={topic.topic} name={topic.topic} hues={hues}>
                      {topic.note}
                    </TopicLine>
                  ))}
                </ul>
              </div>
            ))}
          </div>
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
              <span className="ml-2 font-normal text-gray-11 tabular-nums">{data.date}</span>
            ) : null}
          </>
        }
        action={
          <div className="flex items-center gap-3">
            {waiting && data.requestedAt ? (
              <span className="text-13 text-gray-11 tabular-nums">since {data.requestedAt}</span>
            ) : null}
            <Button size="sm" onClick={update} disabled={busy} aria-busy={busy}>
              {busy ? "Updating…" : "Update"}
            </Button>
          </div>
        }
      />
      {message || latest ? (
        <div className="flex flex-col gap-4 px-4 pb-4">
          {message ? (
            <p role="alert" className="text-13 text-danger">
              {message}
            </p>
          ) : null}
          {latest ? (
            <div key={latest.id} className="animate-fade-in">
              {latest.report ? (
                <ReportView report={latest.report} hues={hues} problemUrls={data.problemUrls} />
              ) : (
                <p className="text-14 text-gray-11">This Assessment can't be shown.</p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
