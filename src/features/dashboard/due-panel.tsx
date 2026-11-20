"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Markdown } from "@/components/ui/markdown";
import { ProblemName } from "@/components/ui/problem-name";
import { useToast } from "@/components/ui/toast";
import { reviewPattern } from "@/features/patterns/actions";
import { daysBetween, formatDate } from "@/lib/dates";
import { difficultyTint } from "@/lib/enums";
import type { DueItem } from "./queries";

type PatternBody = { id: string; title: string; rule: string; why: string | null };

function overdue(dueOn: string, today: string) {
  const days = daysBetween(dueOn, today);
  return days <= 0 ? "today" : `+${days}d`;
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
  const [session, setSession] = useState<string[]>([]);
  const problems = remaining.filter((item) => item.kind === "problem");
  const patterns = remaining.filter((item) => item.kind === "pattern");
  const current = reviewing ? patternBodies[reviewing] : null;

  if (!remaining.length) return <p className="text-13 text-gray-11">Nothing due.</p>;

  return (
    <div className="flex flex-col">
      <ul className="flex flex-col divide-y divide-gray-4">
        {patterns.length ? (
          <li className="flex h-12 items-center gap-3">
            <span className="flex-1 text-13">
              {patterns.length} pattern{patterns.length === 1 ? "" : "s"} to recall
            </span>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const ids = patterns.map((item) => item.id);
                setSession(ids);
                setReviewing(ids[0]);
              }}
            >
              Review
            </Button>
          </li>
        ) : null}
        {problems.map((item) => (
          <li key={item.id} className="flex h-12 items-center gap-3 text-13">
            <Link
              href={`/tracker?problem=${item.problemId}`}
              className="min-w-0 flex-1 hover:underline"
            >
              <ProblemName name={item.title} number={item.number} />
            </Link>
            {item.difficulty ? (
              <Chip appearance="text" tint={difficultyTint[item.difficulty]}>
                {item.difficulty}
              </Chip>
            ) : null}
            <span
              className="shrink-0 whitespace-nowrap text-right text-12 text-gray-11 tabular-nums"
              title={`${item.reason === "redo" ? "Redo" : "Review"} due ${formatDate(item.dueOn)}`}
            >
              {item.reason === "redo" ? "Redo" : "Review"} {overdue(item.dueOn, today)}
            </span>
            <Button size="sm" asChild>
              <Link href={`/tracker?log=${item.problemId}`}>Log</Link>
            </Button>
          </li>
        ))}
      </ul>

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

/** Active recall: title first, rule hidden until revealed; Again / Got it. */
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
      notify(gotIt ? `Next in ${result.data.review_interval_days} days` : "Again tomorrow");
      onDone();
    });

  // Space/Enter reveals, 1 = Again, 2 = Got it.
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
      <span className="text-12 text-gray-11 tabular-nums">
        {position}/{total}
      </span>
      <h2 className="font-semibold text-20 tracking-tight">{pattern.title}</h2>
      {revealed ? (
        <div className="flex animate-fade-in flex-col gap-3">
          <div className="rounded-card bg-gray-2 p-3">
            <Markdown>{pattern.rule}</Markdown>
          </div>
          {pattern.why ? <Markdown className="text-13 text-gray-11">{pattern.why}</Markdown> : null}
          <div className="flex justify-end gap-2">
            <Button disabled={pending} onClick={() => answer(false)}>
              Again
            </Button>
            <Button variant="primary" disabled={pending} onClick={() => answer(true)}>
              Got it
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="primary"
          className="self-start"
          autoFocus
          onClick={() => setRevealed(true)}
        >
          Show rule
        </Button>
      )}
    </div>
  );
}
