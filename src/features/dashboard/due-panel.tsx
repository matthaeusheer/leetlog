"use client";

import { CalendarCheck, Lightbulb, Table2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Markdown } from "@/components/ui/markdown";
import { useToast } from "@/components/ui/toast";
import { reviewPattern } from "@/features/patterns/actions";
import { daysBetween, formatDate } from "@/lib/dates";
import { difficultyHue } from "@/lib/enums";
import type { DueItem } from "./queries";

type PatternBody = { id: string; title: string; rule: string; why: string | null };

function overdueLabel(dueOn: string, today: string) {
  const days = daysBetween(dueOn, today);
  return days <= 0 ? "Today" : days === 1 ? "1 day overdue" : `${days} days overdue`;
}

/** Problems to redo/review (handover §4.5) and patterns due for recall. */
export function DuePanel({
  items,
  patternBodies,
  today,
}: {
  items: DueItem[];
  patternBodies: Record<string, PatternBody>;
  today: string;
}) {
  const [remaining, setRemaining] = useState(items);
  const [reviewing, setReviewing] = useState<string | null>(null);
  // Snapshot of the recall session, so "2 of 3" stays stable as cards are answered.
  const [session, setSession] = useState<string[]>([]);
  const problems = remaining.filter((item) => item.kind === "problem");
  const patterns = remaining.filter((item) => item.kind === "pattern");

  if (!remaining.length) {
    return (
      <EmptyState
        icon={CalendarCheck}
        title="Nothing due"
        description="Set a Redo or Review date in the tracker to schedule a problem."
        className="py-6"
      />
    );
  }

  const queue = patterns.map((item) => item.id);
  const start = (ids: string[]) => {
    setSession(ids);
    setReviewing(ids[0] ?? null);
  };
  const current = reviewing ? patternBodies[reviewing] : null;

  return (
    <div className="flex flex-col gap-4">
      {problems.length ? (
        <div className="flex flex-col gap-1">
          <h3 className="flex items-center gap-1 font-medium text-12 text-gray-11">
            <Table2 className="size-3" strokeWidth={1.5} /> Problems · {problems.length}
          </h3>
          <ul className="flex flex-col divide-y divide-gray-6">
            {problems.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2 py-2">
                <Link
                  href={`/tracker?problem=${item.problemId}`}
                  className="min-w-0 flex-1 truncate text-13 hover:underline"
                >
                  {item.title}
                </Link>
                {item.difficulty ? (
                  <Chip hue={difficultyHue[item.difficulty]}>{item.difficulty}</Chip>
                ) : null}
                <Chip hue="orange">{item.reason === "redo" ? "Redo" : "Review"}</Chip>
                <span
                  className="w-col-xs text-right text-12 text-gray-11 tabular-nums"
                  title={formatDate(item.dueOn)}
                >
                  {overdueLabel(item.dueOn, today)}
                </span>
                <Button size="sm" asChild>
                  <Link href={`/tracker?log=${item.problemId}`}>Log attempt</Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {patterns.length ? (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1 font-medium text-12 text-gray-11">
              <Lightbulb className="size-3" strokeWidth={1.5} /> Patterns to recall ·{" "}
              {patterns.length}
            </h3>
            <Button size="sm" variant="primary" onClick={() => start(queue)}>
              Review all
            </Button>
          </div>
          <ul className="flex flex-col divide-y divide-gray-6">
            {patterns.slice(0, 6).map((item) => (
              <li key={item.id} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1 truncate text-13">{item.title}</span>
                <span className="text-12 text-gray-11 tabular-nums">
                  {overdueLabel(item.dueOn, today)}
                </span>
                <Button size="sm" onClick={() => start([item.id])}>
                  Review
                </Button>
              </li>
            ))}
          </ul>
          {patterns.length > 6 ? (
            <p className="text-12 text-gray-10">+{patterns.length - 6} more in the review queue</p>
          ) : null}
        </div>
      ) : null}

      <Dialog open={current !== null} onOpenChange={(open) => !open && setReviewing(null)}>
        {current ? (
          <DialogContent title="Recall">
            <RecallCard
              key={current.id}
              pattern={current}
              position={session.indexOf(current.id) + 1}
              total={session.length}
              today={today}
              onDone={() => {
                const next = session[session.indexOf(current.id) + 1] ?? null;
                setRemaining((list) => list.filter((item) => item.id !== current.id));
                setReviewing(next);
              }}
            />
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}

/** Active recall: title first, rule hidden until revealed; Got it / Again. */
function RecallCard({
  pattern,
  position,
  total,
  today,
  onDone,
}: {
  pattern: PatternBody;
  position: number;
  total: number;
  today: string;
  onDone: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [pending, startTransition] = useTransition();
  const { notify } = useToast();

  const answer = (gotIt: boolean) =>
    startTransition(async () => {
      const result = await reviewPattern(pattern.id, gotIt, today);
      if (!result.ok) return notify(result.error, "danger");
      notify(
        gotIt ? `Next recall in ${result.data.review_interval_days} days` : "Back to tomorrow",
      );
      onDone();
    });

  // Shortcuts: Space/Enter reveals, 1 = Again, 2 = Got it.
  const answerRef = useRef(answer);
  answerRef.current = answer;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (pending) return;
      if (!revealed && (event.key === " " || event.key === "Enter")) {
        event.preventDefault();
        setRevealed(true);
      } else if (revealed && event.key === "1") answerRef.current(false);
      else if (revealed && event.key === "2") answerRef.current(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, pending]);

  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-12 text-gray-11 tabular-nums">
        {position} of {total}
      </p>
      <h2 className="font-semibold text-20 tracking-tight">{pattern.title}</h2>
      {revealed ? (
        <div className="flex animate-fade-in flex-col gap-3">
          <div className="rounded-card border border-gray-6 bg-gray-2 p-3">
            <Markdown>{pattern.rule}</Markdown>
          </div>
          {pattern.why ? <Markdown className="text-13 text-gray-11">{pattern.why}</Markdown> : null}
          <div className="flex justify-end gap-2">
            <Button disabled={pending} onClick={() => answer(false)}>
              Again <span className="text-12 text-gray-10">1</span>
            </Button>
            <Button variant="primary" disabled={pending} onClick={() => answer(true)}>
              Got it <span className="text-12 opacity-60">2</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-13 text-gray-11">Say the rule out loud, then reveal it.</p>
          <Button
            variant="primary"
            className="self-start"
            autoFocus
            onClick={() => setRevealed(true)}
          >
            Show rule
          </Button>
        </div>
      )}
    </div>
  );
}
