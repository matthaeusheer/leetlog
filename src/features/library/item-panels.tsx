"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { Label, Textarea } from "@/components/ui/input";
import { Markdown } from "@/components/ui/markdown";
import { formatDateCompact } from "@/lib/dates";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import {
  RECALL_MIN_CHARS,
  RECALL_MIN_WORDS,
  recallProblem,
  WHY_MAX_CHARS,
  whyProblem,
} from "@/lib/library/unlock";
import { adoptItem, recallItem } from "./actions";
import type { ItemBody, LibraryKindName, RelatedProblem } from "./queries";

/** The one-line label above a block of an item, like the labels on a Template card. */
function Field({ label, body }: { label: string; body: string | null | undefined }) {
  if (!body) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="font-medium text-12 text-gray-11">{label}</span>
      <Markdown className="text-13">{body}</Markdown>
    </div>
  );
}

/** What an unlocked item holds, in the order of the Template card and the Pattern card. */
export function ItemBodyView({ kind, full }: { kind: LibraryKindName; full: ItemBody }) {
  const { body, code } = full;
  if (kind === "pattern")
    return (
      <div className="flex flex-col gap-4">
        <Field label="Rule" body={body.rule} />
        <Field label="Why" body={body.why} />
        <Field label="Example" body={body.example} />
        <Field label="Trap" body={body.trap} />
      </div>
    );
  return (
    <div className="flex flex-col gap-4">
      <Field label="Signals" body={body.signals} />
      <Field label="Data structures" body={body.data_structures} />
      {code.map((example) => (
        <CodeBlock
          key={example.title}
          code={example.code}
          language={example.language}
          title={example.title}
        />
      ))}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Time" body={body.time_complexity} />
        <Field label="Space" body={body.space_complexity} />
      </div>
      <Field label="Variations" body={body.variations} />
      <Field label="Pitfalls" body={body.pitfalls} />
    </div>
  );
}

/** The related problems with where the user stands, and the way to log an attempt on each. */
export function RelatedProblems({ related }: { related: RelatedProblem[] }) {
  const demo = useDemo();
  return (
    <ul className="flex flex-col divide-y divide-gray-6">
      {related.map((problem) => (
        <li key={problem.number} className="flex items-center justify-between gap-3 py-2">
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-14 text-gray-12">
              <span className="text-gray-11">{problem.number}. </span>
              {problem.title}
            </span>
            <span className="text-12 text-gray-11">
              {problem.attempts
                ? `Attempted ${problem.attempts}x`
                : problem.problemId
                  ? "In your log, no attempt yet"
                  : "Not in your log"}
            </span>
          </div>
          {demo ? null : (
            <Button asChild size="sm" className="shrink-0">
              <Link
                href={
                  problem.problemId
                    ? `/tracker?log=${problem.problemId}`
                    : `/tracker?add=${problem.number}`
                }
                prefetch={false}
              >
                Log attempt
              </Link>
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The recall door: write from memory when you would use the idea. */
export function RecallDoor({ slug }: { slug: string }) {
  const demo = useDemo();
  const router = useRouter();
  const fieldId = useId();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ready = recallProblem(text) === null;

  const unlock = () => {
    if (demo || pending) return;
    setError(null);
    startTransition(async () => {
      const result = await recallItem(slug, text);
      if (!result.ok) return setError(result.error);
      router.refresh();
    });
  };

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        unlock();
      }}
    >
      <Label htmlFor={fieldId}>When would you use this? Answer from memory.</Label>
      <Textarea
        id={fieldId}
        rows={4}
        value={text}
        readOnly={demo}
        disabled={pending}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        placeholder={`At least ${RECALL_MIN_CHARS} characters, ${RECALL_MIN_WORDS} words`}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex items-center gap-3">
        <Button
          type="submit"
          variant="primary"
          disabled={demo || pending || !ready}
          title={demo ? DEMO_DISABLED_HINT : undefined}
        >
          {pending ? "Unlocking…" : "Unlock"}
        </Button>
        {error ? (
          <p id={`${fieldId}-error`} role="alert" className="text-13 text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** The adopt panel: the Why note, the Problems to link, and the weekly pace. */
export function AdoptPanel({
  slug,
  kind,
  linkable,
  left,
  freeAt,
}: {
  slug: string;
  kind: LibraryKindName;
  /** The user's Problems related to the item, with an Attempt: pre-selected for linking. */
  linkable: { id: string; name: string }[];
  left: number;
  /** When the next adoption frees up, if none is left. */
  freeAt: string | null;
}) {
  const demo = useDemo();
  const router = useRouter();
  const fieldId = useId();
  const [why, setWhy] = useState("");
  const [linked, setLinked] = useState(() => new Set(linkable.map((problem) => problem.id)));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const noun = kind === "template" ? "templates" : "patterns";
  const blocked = demo || left === 0;

  const adopt = () => {
    if (blocked || pending) return;
    const problem = whyProblem(why);
    if (problem) return setError(problem);
    setError(null);
    startTransition(async () => {
      const result = await adoptItem(slug, why, [...linked]);
      if (!result.ok) return setError(result.error);
      // The copy opens in the Editor, with the "make it yours" banner.
      router.push(`/${noun}?${kind}=${result.data.id}`);
    });
  };

  return (
    <form
      className="flex flex-col gap-4 rounded-card border border-gray-6 p-4"
      aria-label={`Add to my ${noun}`}
      onSubmit={(event) => {
        event.preventDefault();
        adopt();
      }}
    >
      <div className="flex flex-col gap-1">
        <Label htmlFor={fieldId}>Why are you adding this?</Label>
        <Textarea
          id={fieldId}
          rows={2}
          maxLength={WHY_MAX_CHARS}
          value={why}
          readOnly={demo}
          disabled={pending}
          onChange={(event) => setWhy(event.target.value)}
        />
        <span className="self-end text-12 text-gray-11" aria-hidden="true">
          {why.length}/{WHY_MAX_CHARS}
        </span>
      </div>

      {linkable.length ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-medium text-12 text-gray-11">Link to your problems</legend>
          {linkable.map((problem) => (
            <label key={problem.id} className="flex items-center gap-2 text-14 text-gray-12">
              <input
                type="checkbox"
                className="size-4 accent-accent"
                checked={linked.has(problem.id)}
                disabled={demo || pending}
                onChange={(event) =>
                  setLinked((current) => {
                    const next = new Set(current);
                    if (event.target.checked) next.add(problem.id);
                    else next.delete(problem.id);
                    return next;
                  })
                }
              />
              {problem.name}
            </label>
          ))}
        </fieldset>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          variant="primary"
          disabled={blocked || pending}
          title={demo ? DEMO_DISABLED_HINT : undefined}
        >
          {pending ? "Adding…" : `Add to my ${noun}`}
        </Button>
        <span className="text-13 text-gray-11">
          {left === 0 && freeAt
            ? `Next one frees up on ${formatDateCompact(freeAt.slice(0, 10))}`
            : `${left} of 3 left this week`}
        </span>
        {error ? (
          <p role="alert" className="w-full text-13 text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
