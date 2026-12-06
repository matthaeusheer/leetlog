"use client";

import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { CodeBlock, preloadHighlighter } from "@/components/ui/code-block";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import {
  beats,
  codeGrammar,
  defaultSubmission,
  formatMemory,
  formatSubmitTime,
  languageLabel,
  newestFirst,
  submissionGist,
  verdict,
} from "@/lib/submissions";
import { tintStyle } from "@/lib/tints";
import type { Submission } from "@/lib/types";
import { getSubmissions } from "./actions";
import { isPhone } from "./phone-view";

type Load =
  | { state: "loading" }
  | { state: "failed" }
  | { state: "loaded"; submissions: Submission[] };

/** A load quicker than this shows no skeleton: the section just fades in (or never appears). */
const SKELETON_DELAY = 200;

/**
 * The Attempt view's Submissions (GLOSSARY.md): loaded when the view opens, not with the Tracker.
 * A skeleton while loading, then the list and the chosen one fade in together; one line and
 * Retry when the load fails; nothing at all for an Attempt without any.
 */
export function AttemptSubmissions({ attemptId }: { attemptId: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [slow, setSlow] = useState(false);
  // Only the latest request decides; none after the view has gone.
  const request = useRef(0);

  const fetchSubmissions = useCallback(
    (skeletonDelay: number) => {
      const ticket = ++request.current;
      setLoad({ state: "loading" });
      setSlow(skeletonDelay === 0);
      const timer = skeletonDelay > 0 ? window.setTimeout(() => setSlow(true), skeletonDelay) : 0;
      const settle = (next: Load) => {
        window.clearTimeout(timer);
        if (request.current === ticket) setLoad(next);
      };
      // The highlighter loads alongside, so the code shows highlighted from its first frame.
      Promise.all([getSubmissions(attemptId), preloadHighlighter().catch(() => undefined)]).then(
        ([result]) =>
          settle(result.ok ? { state: "loaded", submissions: result.data } : { state: "failed" }),
        () => settle({ state: "failed" }),
      );
      return () => {
        window.clearTimeout(timer);
        request.current++;
      };
    },
    [attemptId],
  );

  useEffect(() => fetchSubmissions(SKELETON_DELAY), [fetchSubmissions]);

  if (load.state === "loading") {
    return slow ? <SubmissionsSkeleton /> : null;
  }
  if (load.state === "failed") {
    return (
      <section aria-label="Submissions" className="animate-fade-in">
        <span className="inline-flex items-center gap-2 text-12 text-danger">
          Submissions not loaded
          <Button size="sm" onClick={() => fetchSubmissions(0)}>
            Retry
          </Button>
        </span>
      </section>
    );
  }
  if (load.submissions.length === 0) return null;
  // The latest submit on top.
  return <SubmissionsSection submissions={newestFirst(load.submissions)} />;
}

function SectionLabel({ id }: { id?: string }) {
  return (
    <h4 id={id} className="font-medium text-12 text-gray-11">
      Submissions
    </h4>
  );
}

function SubmissionsSkeleton() {
  return (
    <section aria-label="Submissions" aria-busy="true" className="flex flex-col gap-2">
      <SectionLabel />
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="-mx-4 flex gap-2 overflow-hidden px-4 sm:mx-0 sm:w-64 sm:shrink-0 sm:flex-col sm:gap-1 sm:px-0">
          {[0, 1, 2].map((row) => (
            <Skeleton
              key={row}
              className="h-10 w-32 shrink-0 max-sm:rounded-full sm:h-8 sm:w-full"
            />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-48 w-full rounded-card" />
        </div>
      </div>
    </section>
  );
}

const NEXT_KEYS: Record<string, (index: number, count: number) => number> = {
  ArrowDown: (index, count) => Math.min(index + 1, count - 1),
  ArrowRight: (index, count) => Math.min(index + 1, count - 1),
  ArrowUp: (index) => Math.max(index - 1, 0),
  ArrowLeft: (index) => Math.max(index - 1, 0),
  Home: () => 0,
  End: (_index, count) => count - 1,
};

function SubmissionsSection({ submissions }: { submissions: Submission[] }) {
  const [chosenId, setChosenId] = useState(() => defaultSubmission(submissions));
  const chosen = submissions.find((submission) => submission.id === chosenId) ?? submissions[0];
  const base = useId();
  const tabId = (id: string) => `${base}-tab-${id}`;
  const panelId = `${base}-panel`;
  const listRef = useRef<HTMLDivElement>(null);

  // Phones: the chips scroll sideways; the chosen one is in sight, clear of the edge, from the
  // first frame and after every move.
  useLayoutEffect(() => {
    const list = listRef.current;
    const tab = chosenId ? document.getElementById(`${base}-tab-${chosenId}`) : null;
    if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
    const gutter = Number.parseFloat(getComputedStyle(list).paddingLeft) || 0;
    const start = tab.offsetLeft - gutter;
    const end = tab.offsetLeft + tab.offsetWidth + gutter;
    if (start < list.scrollLeft) list.scrollLeft = start;
    else if (end > list.scrollLeft + list.clientWidth) list.scrollLeft = end - list.clientWidth;
  }, [base, chosenId]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = NEXT_KEYS[event.key];
    if (!next || !chosen) return;
    event.preventDefault();
    const index = submissions.indexOf(chosen);
    const target = submissions[next(index, submissions.length)];
    if (!target) return;
    setChosenId(target.id);
    // The effect above scrolls it into sight, clear of the edge.
    document.getElementById(tabId(target.id))?.focus({ preventScroll: true });
  }

  if (!chosen) return null;
  return (
    <section
      aria-labelledby={`${base}-label`}
      className="flex min-w-0 animate-fade-in flex-col gap-2"
    >
      <SectionLabel id={`${base}-label`} />
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:gap-6">
        <div
          ref={listRef}
          role="tablist"
          // Rendered once loaded, on the client: chips in a row on phones, a list from `sm` up.
          aria-orientation={isPhone() ? "horizontal" : "vertical"}
          aria-labelledby={`${base}-label`}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          className={cn(
            // Phones: a row of chips scrolling sideways, edge to edge.
            "relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none",
            // sm up: a list at the left.
            "sm:mx-0 sm:w-64 sm:shrink-0 sm:flex-col sm:gap-px sm:self-start sm:overflow-visible sm:p-0",
          )}
        >
          {submissions.map((submission) => {
            const selected = submission.id === chosen.id;
            const { label, tint } = verdict(submission.status);
            const gist = submissionGist(submission);
            return (
              <button
                key={submission.id}
                id={tabId(submission.id)}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => setChosenId(submission.id)}
                className={cn(
                  "flex shrink-0 items-center gap-3 text-left text-13 transition-colors duration-150 ease-out focus-visible:-outline-offset-2",
                  "h-10 rounded-full border px-4",
                  "sm:h-8 sm:w-full sm:rounded-control sm:border-0 sm:px-2",
                  selected
                    ? "border-accent bg-accent-subtle"
                    : "border-gray-6 hover:bg-gray-3 active:bg-gray-4",
                )}
              >
                <span className="text-12 text-gray-10 tabular-nums">
                  {formatSubmitTime(submission.submitted_at)}
                </span>
                <span className="tint-text truncate font-medium sm:flex-1" style={tintStyle(tint)}>
                  {label}
                </span>
                {gist ? (
                  <span className="text-12 text-gray-11 tabular-nums max-sm:hidden">{gist}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <SubmissionDetail
          key={chosen.id}
          id={panelId}
          labelledBy={tabId(chosen.id)}
          submission={chosen}
        />
      </div>
    </section>
  );
}

function SubmissionDetail({
  id,
  labelledBy,
  submission,
}: {
  id: string;
  labelledBy: string;
  submission: Submission;
}) {
  const { label, tint } = verdict(submission.status);
  const language = languageLabel(submission.language);
  const accepted = submission.status === "accepted";
  // The code block's caption names the language; without code it stands with the figures.
  const showLanguage = submission.code === null && language !== null;
  const hasTests = submission.passed_tests !== null && submission.total_tests !== null;
  const failing =
    submission.failed_input !== null ||
    submission.actual_output !== null ||
    submission.expected_output !== null;

  return (
    <div
      id={id}
      role="tabpanel"
      aria-labelledby={labelledBy}
      // Nothing in it to focus without code: the panel itself takes the Tab stop (APG tabs).
      tabIndex={submission.code === null ? 0 : undefined}
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-3">
        <p className="tint-text font-medium text-16 tracking-tight" style={tintStyle(tint)}>
          {label}
        </p>
        {!accepted && hasTests ? (
          <p className="text-13 text-gray-11 tabular-nums">
            <span className="text-gray-12">
              {submission.passed_tests} / {submission.total_tests}
            </span>{" "}
            testcases passed
          </p>
        ) : null}
      </div>

      {showLanguage || submission.runtime_ms !== null || submission.memory_kb !== null ? (
        <dl className="grid grid-cols-2 gap-3 sm:flex sm:gap-6">
          {showLanguage && language ? <Measure term="Language" value={language} /> : null}
          {submission.runtime_ms !== null ? (
            <Measure
              term="Runtime"
              value={`${submission.runtime_ms} ms`}
              share={beats(submission.runtime_percentile)}
            />
          ) : null}
          {submission.memory_kb !== null ? (
            <Measure
              term="Memory"
              value={formatMemory(submission.memory_kb)}
              share={beats(submission.memory_percentile)}
            />
          ) : null}
        </dl>
      ) : null}

      {submission.error_message !== null ? (
        <MonoBlock label="Error" text={submission.error_message} />
      ) : null}
      {failing ? (
        <div className="grid min-w-0 grid-cols-2 gap-3">
          {submission.failed_input !== null ? (
            <MonoBlock label="Input" text={submission.failed_input} className="col-span-2" />
          ) : null}
          {submission.actual_output !== null ? (
            <MonoBlock label="Output" text={submission.actual_output} />
          ) : null}
          {submission.expected_output !== null ? (
            <MonoBlock label="Expected" text={submission.expected_output} />
          ) : null}
        </div>
      ) : null}

      {submission.code !== null ? (
        <CodeBlock
          code={submission.code}
          language={codeGrammar(submission.language)}
          title={language ?? "Code"}
          lineNumbers
          className="min-w-0"
        />
      ) : null}
    </div>
  );
}

/** One figure of a Submission; `share`: the "beats N%" after it. */
function Measure({ term, value, share }: { term: string; value: string; share?: string | null }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="font-medium text-12 text-gray-11">{term}</dt>
      <dd className="flex items-baseline gap-2 tabular-nums">
        <span className="font-medium text-16 text-gray-12 tracking-tight">{value}</span>
        {share ? <span className="text-12 text-gray-10">{share}</span> : null}
      </dd>
    </div>
  );
}

/** A failing test's part or an error, as the judge wrote it. */
function MonoBlock({
  label,
  text,
  className,
}: {
  label: string;
  text: string;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="font-medium text-12 text-gray-11">{label}</span>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-control border border-gray-6 bg-gray-2 px-3 py-2 font-mono text-13 text-gray-12">
        {text}
      </pre>
    </div>
  );
}
