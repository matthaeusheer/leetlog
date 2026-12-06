"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useId, useState, useTransition } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { Label, Textarea } from "@/components/ui/input";
import {
  DETAIL_LAYOUT_CLASS,
  DetailField,
  DetailFooter,
  DetailSections,
  SECTION_LABEL,
} from "@/features/knowledge/detail-sheet";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import {
  ADOPT_LIMIT,
  RECALL_MIN_CHARS,
  RECALL_MIN_WORDS,
  recallProblem,
  WHY_MAX_CHARS,
  whyProblem,
} from "@/lib/library/unlock";
import { adoptItem, recallItem } from "./actions";
import { KIND_LIST } from "./kind";
import type { ItemBody, LibraryKindName, RelatedProblem } from "./queries";

/**
 * What an unlocked item holds, as sections of the detail sheet: the order and labels of the
 * Template and Pattern editors (the name is the sheet's title, the Topic its chip).
 */
export function ItemBodyView({ kind, full }: { kind: LibraryKindName; full: ItemBody }) {
  const { body, code } = full;
  if (kind === "pattern")
    return (
      <>
        <DetailField label="Rule" body={body.rule} />
        <DetailField label="Why" body={body.why} />
        <DetailField label="Example" body={body.example} />
        <DetailField label="Trap" body={body.trap} />
      </>
    );
  return (
    <>
      <DetailField label="Signals" body={body.signals} />
      <DetailField label="Data structures" body={body.data_structures} />
      {code.length ? (
        <section aria-label="Code examples" className="flex flex-col gap-2">
          <h3 className={SECTION_LABEL}>Code examples</h3>
          {code.map((example) => (
            <CodeBlock
              key={example.title}
              code={example.code}
              language={example.language}
              title={example.title}
            />
          ))}
        </section>
      ) : null}
      {body.time_complexity || body.space_complexity ? (
        <div className="grid grid-cols-1 gap-x-3 gap-y-6 sm:grid-cols-2">
          <DetailField label="Time Complexity" body={body.time_complexity} />
          <DetailField label="Space Complexity" body={body.space_complexity} />
        </div>
      ) : null}
      <DetailField label="Variations" body={body.variations} />
      <DetailField label="Pitfalls" body={body.pitfalls} />
    </>
  );
}

/** The related problems with where the user stands, and the way to log an attempt on each. */
export function RelatedProblems({ label, related }: { label: string; related: RelatedProblem[] }) {
  const demo = useDemo();
  return (
    <section aria-label={label} className="flex flex-col gap-1">
      <h3 className={SECTION_LABEL}>{label}</h3>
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
    </section>
  );
}

/** The footer's Close: the sheet is read-only, so there is nothing to cancel. */
export function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <Button variant="ghost" onClick={onClose}>
      Close
    </Button>
  );
}

const errorNote = (id: string, error: string | null) =>
  error ? (
    <p id={id} role="alert" className="w-full text-13 text-danger">
      {error}
    </p>
  ) : null;

/**
 * A locked item's sheet: `children` (the item and the problems to log), then the recall door,
 * written from memory, with Unlock in the footer.
 */
export function RecallDoor({
  slug,
  onClose,
  children,
}: {
  slug: string;
  onClose: () => void;
  children: ReactNode;
}) {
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
      className={DETAIL_LAYOUT_CLASS}
      onSubmit={(event) => {
        event.preventDefault();
        unlock();
      }}
    >
      <DetailSections>
        {children}
        <div className="flex flex-col gap-1">
          <Label htmlFor={fieldId}>
            Or recall it: when would you use this? Answer from memory.
          </Label>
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
        </div>
      </DetailSections>
      <DetailFooter
        end={
          <>
            <CloseButton onClose={onClose} />
            <Button
              type="submit"
              variant="primary"
              disabled={demo || pending || !ready}
              title={demo ? DEMO_DISABLED_HINT : undefined}
            >
              {pending ? "Unlocking…" : "Unlock"}
            </Button>
          </>
        }
        note={errorNote(`${fieldId}-error`, error)}
      />
    </form>
  );
}

/**
 * An open item's sheet: `children` (the item and its problems), then the Why note and the
 * Problems to link, with the weekly pace and "Make it yours" in the footer.
 */
export function AdoptPanel({
  slug,
  kind,
  linkable,
  left,
  freeLabel,
  onClose,
  children,
}: {
  slug: string;
  kind: LibraryKindName;
  /** The user's Problems related to the item, with an Attempt: pre-selected for linking. */
  linkable: { id: string; name: string }[];
  left: number;
  /** When the next adoption frees up (a date in the viewer's time zone), if none is left. */
  freeLabel: string | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const demo = useDemo();
  const router = useRouter();
  const fieldId = useId();
  const [why, setWhy] = useState("");
  const [linked, setLinked] = useState(() => new Set(linkable.map((problem) => problem.id)));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const noun = KIND_LIST[kind];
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
      className={DETAIL_LAYOUT_CLASS}
      aria-label={`Add to my ${noun}`}
      onSubmit={(event) => {
        event.preventDefault();
        adopt();
      }}
    >
      <DetailSections>
        {children}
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
            <legend className={SECTION_LABEL}>Link to your problems</legend>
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
      </DetailSections>
      <DetailFooter
        end={
          <>
            <CloseButton onClose={onClose} />
            <Button
              type="submit"
              variant="primary"
              disabled={blocked || pending}
              title={demo ? DEMO_DISABLED_HINT : undefined}
            >
              {pending ? "Adding…" : "Make it yours"}
            </Button>
          </>
        }
        note={errorNote(`${fieldId}-error`, error)}
      >
        <span className="text-13 text-gray-11">
          {left === 0 && freeLabel
            ? `Next one frees up on ${freeLabel}`
            : `${left} of ${ADOPT_LIMIT} left this week`}
        </span>
      </DetailFooter>
    </form>
  );
}
