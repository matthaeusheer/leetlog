"use client";

import { ChevronDown, ChevronRight, Download, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ProblemName } from "@/components/ui/problem-name";
import { Skeleton } from "@/components/ui/skeleton";
import { SETUP_CARDS, setupHref } from "@/features/settings/setup-links";
import { cn } from "@/lib/cn";
import { difficultyTint, solveTint } from "@/lib/enums";
import type { ProblemSite } from "@/lib/extension/problem-facts";
import {
  isUnderWay,
  pageMessage,
  readExtensionMessage,
  type SiteProgress,
  stalledSites,
} from "@/lib/import/bridge";
import { type ImportHistory, parseImportHistory } from "@/lib/import/history";
import { missingExtensionText } from "@/lib/import/missing-extension";
import type { ReviewAttempt, ReviewProblem } from "@/lib/import/plan";
import {
  batches,
  type Chosen,
  counts,
  type ImportFilters,
  initialChoice,
  isFiltering,
  matchesFilters,
  mergeChoice,
  NO_FILTERS,
  toSelection,
  withoutCode,
} from "@/lib/import/review";
import { type GutterDigits, gutterDigits } from "@/lib/number-gutter";
import type { Tint } from "@/lib/tints";
import { previewImport, runImport } from "./actions";
import { callAction, pageCallDeps } from "./call-action";
import type { DevBridgeMode } from "./dev-bridge";
import { ImportFilterBar } from "./import-filter-bar";
import { useStuckToBottom } from "./use-stuck-to-bottom";

/** Import is still being polished (owner): marked Beta wherever it is offered as a feature. */
const IMPORT_TITLE = (
  <span className="flex items-center gap-2">
    Import <Badge>Beta</Badge>
  </span>
);

const SITE_NAME: Record<ProblemSite, string> = { leetcode: "LeetCode", neetcode: "NeetCode" };
const LOG_IN: Record<ProblemSite, string> = {
  leetcode: "https://leetcode.com/accounts/login/",
  neetcode: "https://neetcode.io/",
};
/** How long the page waits for the Extension to answer before offering it. */
const DETECT_MS = 2500;
const PREVIEW_DEBOUNCE_MS = 400;
/**
 * The Extension sends news at least every 20 s while it reads. This long without any: it stopped
 * (its worker died, a tab froze), so what was still under way offers Retry instead of spinning.
 */
const SILENCE_MS = 60_000;

type ExtensionState = "detecting" | "missing" | "ready";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** "Aug 4" this year, "Oct 24, 2019" before. */
function formatDay(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  const thisYear = date.getUTCFullYear() === new Date().getUTCFullYear();
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: thisYear ? undefined : "numeric",
    timeZone: "UTC",
  });
}

/** Where an Attempt's Submissions came from, written out. */
function SiteMark({ site }: { site: ProblemSite }) {
  return (
    <span className="inline-flex h-5 items-center rounded-chip border border-line px-2 text-12 text-fg-muted">
      {SITE_NAME[site]}
    </span>
  );
}

function Checkbox({
  checked,
  indeterminate = false,
  disabled = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange?: () => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="size-4 shrink-0 cursor-pointer accent-accent disabled:cursor-default disabled:opacity-50"
    />
  );
}

/** A day whose Attempt is in LeetLog already (Import only adds its missing Submissions). */
const inLeetLog = (attempt: ReviewAttempt) => attempt.state !== "new";

/**
 * "Import 1 Problem · 5 Attempts · adds to 1 in LeetLog": only what is new, named. The additions
 * only fit on wider screens; on a phone the day rows say it.
 */
function importLabel(total: { problems: number; attempts: number; additions: number }) {
  const parts = [
    total.problems ? plural(total.problems, "Problem") : null,
    total.attempts || !total.additions ? plural(total.attempts, "Attempt") : null,
  ].filter(Boolean);
  const additions = `adds to ${total.additions} in LeetLog`;
  if (!parts.length) return `Add to ${plural(total.additions, "Attempt")} in LeetLog`;
  return (
    // One span: the button's flex gap would split the text.
    <span>
      Import {parts.join(" · ")}
      {total.additions ? <span className="hidden sm:inline"> · {additions}</span> : null}
    </span>
  );
}

function DayChip({ attempt, chosen }: { attempt: ReviewAttempt; chosen: boolean }) {
  return (
    <span
      title={inLeetLog(attempt) ? "In LeetLog" : undefined}
      className={cn(
        "inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-chip border border-line px-2 text-12 tabular-nums",
        attempt.solved === "No" && "border-dashed",
        inLeetLog(attempt) && "border-transparent bg-element",
        chosen ? "text-fg" : "text-fg-subtle",
      )}
    >
      {formatDay(attempt.day)}
      {inLeetLog(attempt) ? <span className="sr-only">in LeetLog</span> : null}
      {attempt.solved === "No" ? (
        <>
          <X aria-hidden className="size-3" strokeWidth={1.5} />
          <span className="sr-only">not solved</span>
        </>
      ) : null}
    </span>
  );
}

/**
 * What the Extension is doing on each site, in the footer, written out: it counts Submissions
 * (every submit), while Import counts Problems and Attempts (one per Problem and day).
 */
function SiteStatus({ site, onRetry }: { site: SiteProgress; onRetry: () => void }) {
  const name = SITE_NAME[site.site];
  const submissions = plural(site.read, "submission");
  const link = "text-accent underline-offset-2 hover:underline";
  return (
    <span className="whitespace-nowrap">
      <span className="font-medium text-fg">{name}</span>{" "}
      {site.state === "signed_out" ? (
        <a href={LOG_IN[site.site]} target="_blank" rel="noreferrer" className={link}>
          Log in to read it
        </a>
      ) : site.state === "failed" || site.state === "slowed" ? (
        <>
          {site.state === "failed"
            ? "couldn't be read"
            : `${submissions} read, the site asked to wait`}{" "}
          ·{" "}
          <button type="button" onClick={onRetry} className={link}>
            Retry
          </button>
        </>
      ) : (
        <span className="tabular-nums">
          {site.state === "done"
            ? `${submissions} read`
            : site.state === "waiting"
              ? `${submissions} read, waiting for the site…`
              : `${submissions} read so far…`}
        </span>
      )}
    </span>
  );
}

function ProblemRow({
  row,
  digits,
  days,
  open,
  topicTint,
  onToggle,
  onToggleDay,
  onOpen,
}: {
  row: ReviewProblem;
  digits: GutterDigits;
  days: Set<string> | undefined;
  open: boolean;
  topicTint: Tint;
  onToggle: () => void;
  onToggleDay: (day: string) => void;
  onOpen: () => void;
}) {
  const fresh = row.attempts.filter((attempt) => attempt.state !== "existing");
  const picked = fresh.filter((attempt) => days?.has(attempt.day)).length;
  const selected = picked > 0;
  const chips = row.attempts.map((attempt) => (
    <DayChip key={attempt.day} attempt={attempt} chosen={selected && !!days?.has(attempt.day)} />
  ));
  return (
    <li className="border-line border-b last:border-b-0">
      <div className="flex min-h-tap items-center gap-3 px-4 py-2 text-13">
        <Checkbox
          label={`Import ${row.facts.name}`}
          checked={selected}
          indeterminate={selected && picked < fresh.length}
          onChange={onToggle}
        />
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={open}
          className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left"
        >
          <ProblemName
            name={row.facts.name}
            number={row.facts.number}
            digits={digits}
            className={cn("w-full", selected ? "text-fg" : "text-fg-subtle")}
            nameClassName="truncate"
          />
          <span className="flex flex-wrap gap-1 lg:hidden">{chips}</span>
        </button>
        <span className="hidden w-col-difficulty lg:block">
          {row.facts.difficulty ? (
            <Chip appearance="text" tint={difficultyTint[row.facts.difficulty]}>
              {row.facts.difficulty}
            </Chip>
          ) : null}
        </span>
        <span className="hidden w-col-md lg:block">
          {row.facts.topic ? <Chip tint={topicTint}>{row.facts.topic}</Chip> : null}
        </span>
        <span className="hidden w-col-lg flex-wrap items-center gap-1 lg:flex">{chips}</span>
        <button
          type="button"
          aria-label={open ? "Hide attempts" : "Show attempts"}
          onClick={onOpen}
          className="flex size-4 items-center justify-center text-fg-subtle hover:text-fg"
        >
          {open ? (
            <ChevronDown className="size-4" strokeWidth={1.5} />
          ) : (
            <ChevronRight className="size-4" strokeWidth={1.5} />
          )}
        </button>
      </div>
      {open ? (
        <ul className="border-line border-t bg-surface py-1">
          {row.attempts.map((attempt) => {
            const existing = attempt.state === "existing";
            return (
              <li key={attempt.day} className="flex h-10 items-center gap-3 px-4 text-13 sm:pl-12">
                <Checkbox
                  label={`Import ${formatDay(attempt.day)}`}
                  checked={existing || !!days?.has(attempt.day)}
                  disabled={existing}
                  onChange={() => onToggleDay(attempt.day)}
                />
                <span className="w-col-xs whitespace-nowrap text-fg tabular-nums">
                  {formatDay(attempt.day)}
                </span>
                <span className="w-col-xs">
                  {attempt.solved ? (
                    <Chip appearance="dot" tint={solveTint[attempt.solved]}>
                      {attempt.solved}
                    </Chip>
                  ) : null}
                </span>
                <span className="flex gap-1">
                  {attempt.sites.map((site) => (
                    <SiteMark key={site} site={site} />
                  ))}
                </span>
                <span className="ml-auto whitespace-nowrap text-12 text-fg-subtle">
                  {inLeetLog(attempt) ? "In LeetLog" : null}
                  {existing ? null : (
                    <span className="hidden sm:inline">
                      {inLeetLog(attempt)
                        ? ` · adds ${plural(attempt.newSubmissions, "submission")}`
                        : plural(attempt.newSubmissions, "submission")}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}

const SKELETON_KEYS = ["a", "b", "c", "d", "e", "f"];

function SkeletonRows({ count }: { count: number }) {
  return (
    <>
      {SKELETON_KEYS.slice(0, count).map((key) => (
        <li
          key={key}
          className="flex h-tap items-center gap-3 border-line border-b px-4 last:border-b-0"
        >
          <Skeleton className="size-4" />
          <Skeleton className="h-3 w-48" />
        </li>
      ))}
    </>
  );
}

/**
 * The Import page (#476): finds the Extension, lets it read the history on LeetCode and
 * NeetCode, shows what is new, and imports what the user keeps chosen.
 */
export function ImportPage({
  topicTints,
  devBridge = null,
}: {
  /** The user's Topics' tints, by name. */
  topicTints: Record<string, Tint>;
  /** Local dev only: answer as a made-up Extension. */
  devBridge?: DevBridgeMode | null;
}) {
  const router = useRouter();
  const [extension, setExtension] = useState<ExtensionState>("detecting");
  const [sites, setSites] = useState<SiteProgress[]>([]);
  const [history, setHistory] = useState<ImportHistory | null>(null);
  const [rows, setRows] = useState<ReviewProblem[] | null>(null);
  /** The history `rows` were planned from: while it isn't the latest, the review is not final. */
  const [rowsFor, setRowsFor] = useState<ImportHistory | null>(null);
  const [chosen, setChosen] = useState<Chosen>(() => new Map());
  const [readError, setReadError] = useState<string | null>(null);
  const [importing, setImporting] = useState<{ done: number; total: number } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ImportFilters>(NO_FILTERS);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [existingOpen, setExistingOpen] = useState(false);
  // The footer's top line shows only while rows scroll under it.
  const { sentinelRef: footerSentinelRef, stuck: footerStuck } = useStuckToBottom();
  const rowsRef = useRef<ReviewProblem[]>([]);
  const chosenRef = useRef<Chosen>(chosen);
  chosenRef.current = chosen;
  const sitesRef = useRef<SiteProgress[]>(sites);
  sitesRef.current = sites;

  /** When the Extension last said anything about the read. */
  const heardAt = useRef(0);

  const start = useCallback(() => {
    heardAt.current = Date.now();
    setReadError(null);
    window.postMessage(pageMessage("start"), window.location.origin);
  }, []);

  // Find the Extension, then let it read. A late answer (installed meanwhile) still starts it.
  useEffect(() => {
    let uninstall: (() => void) | undefined;
    let cancelled = false;
    if (devBridge) {
      void import("./dev-bridge").then(({ installDevBridge }) => {
        if (!cancelled) uninstall = installDevBridge(devBridge);
      });
    }
    let ready = false;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const message = readExtensionMessage(event.data);
      if (!message) return;
      if (message.type === "ready") {
        if (ready) return;
        ready = true;
        setExtension("ready");
        start();
        return;
      }
      heardAt.current = Date.now();
      setSites(message.sites);
      if (message.type === "history") {
        const parsed = parseImportHistory(message.history);
        if (parsed.ok) setHistory(parsed.value);
        else setReadError("LeetLog can't read what the Extension sent. Update the Extension.");
      }
    };
    window.addEventListener("message", onMessage);
    const ping = () => window.postMessage(pageMessage("ping"), window.location.origin);
    const pinger = window.setInterval(() => (ready ? window.clearInterval(pinger) : ping()), 300);
    ping();
    const giveUp = window.setTimeout(() => {
      if (!ready) setExtension("missing");
    }, DETECT_MS);
    // Back from logging in on a site (or from installing): read again.
    const onFocus = () => {
      if (!ready) ping();
      else if (sitesRef.current.some((site) => site.state === "signed_out")) start();
    };
    window.addEventListener("focus", onFocus);
    // Silent too long while reading: the read stopped somewhere; offer Retry.
    const watchdog = window.setInterval(() => {
      if (!ready || Date.now() - heardAt.current < SILENCE_MS) return;
      const now = sitesRef.current;
      if (now.length > 0 && !now.some((site) => isUnderWay(site.state))) return;
      setSites(stalledSites(now));
    }, 5_000);
    return () => {
      window.clearInterval(watchdog);
      cancelled = true;
      uninstall?.();
      window.removeEventListener("message", onMessage);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(pinger);
      window.clearTimeout(giveUp);
    };
  }, [devBridge, start]);

  // Rows follow the history as it streams in; what the user deselected stays deselected.
  useEffect(() => {
    if (!history) return;
    let stale = false;
    const timer = window.setTimeout(async () => {
      // Redeployed since this page loaded: it reloads itself. Offline: it offers Read again.
      const result = await callAction(() => previewImport(withoutCode(history)), pageCallDeps);
      if (stale || !result) return;
      if (!result.ok) {
        setReadError(result.error);
        return;
      }
      setChosen(mergeChoice(rowsRef.current, result.data, chosenRef.current));
      rowsRef.current = result.data;
      setRows(result.data);
      setRowsFor(history);
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [history]);

  const reading =
    extension === "ready" && (sites.length === 0 || sites.some((site) => isUnderWay(site.state)));
  const fresh = useMemo(() => (rows ?? []).filter((row) => row.state !== "existing"), [rows]);
  const existing = useMemo(() => (rows ?? []).filter((row) => row.state === "existing"), [rows]);
  const shown = useMemo(
    () => fresh.filter((row) => matchesFilters(row, filters)),
    [fresh, filters],
  );
  const total = counts(fresh, chosen);
  const digits = gutterDigits(shown.map((row) => row.facts.number));
  const shownChosen = shown.filter((row) => (chosen.get(row.key)?.size ?? 0) > 0).length;

  const topicOptions = useMemo(
    () =>
      [...new Set(fresh.flatMap((row) => (row.facts.topic ? [row.facts.topic] : [])))]
        .sort()
        .map((name) => ({ value: name, label: name, tint: topicTints[name] ?? null })),
    [fresh, topicTints],
  );

  const toggleRow = (row: ReviewProblem) =>
    setChosen((current) => {
      const next = new Map(current);
      if ((current.get(row.key)?.size ?? 0) > 0) next.delete(row.key);
      else next.set(row.key, initialChoice([row]).get(row.key) ?? new Set());
      return next;
    });
  const toggleDay = (row: ReviewProblem, day: string) =>
    setChosen((current) => {
      const next = new Map(current);
      const days = new Set(current.get(row.key));
      if (days.has(day)) days.delete(day);
      else days.add(day);
      next.set(row.key, days);
      return next;
    });
  const toggleShown = () =>
    setChosen((current) => {
      const next = new Map(current);
      const all = shownChosen === shown.length;
      for (const row of shown) {
        if (all) next.delete(row.key);
        else next.set(row.key, initialChoice([row]).get(row.key) ?? new Set());
      }
      return next;
    });
  const toggleOpen = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  async function importChosen() {
    if (!history || !rows) return;
    const work = batches(history, rows, toSelection(chosen));
    setImportError(null);
    setImporting({ done: 0, total: work.length });
    let newest: { problemId: string; attemptId: string } | null = null;
    for (const [index, batch] of work.entries()) {
      const result = await callAction(
        () => runImport(batch.history, batch.selection),
        pageCallDeps,
      );
      if (!result) return;
      if (!result.ok) {
        // Batches already written stay; the next try writes nothing twice.
        setImporting(null);
        setImportError(result.error);
        return;
      }
      newest = result.data.newest ?? newest;
      setImporting({ done: index + 1, total: work.length });
    }
    router.push(
      newest ? `/tracker?highlight=${newest.problemId}&attempt=${newest.attemptId}` : "/tracker",
    );
  }

  if (extension === "missing") {
    return (
      <PageColumn>
        <PageHeader title={IMPORT_TITLE} />
        <Card className="flex flex-col items-center gap-4 px-6 py-16 text-center">
          <span className="flex size-10 items-center justify-center rounded-control border border-line bg-surface text-fg-muted">
            <Download className="size-5" strokeWidth={1.5} />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold text-16 text-fg tracking-tight">
              Import needs the Browser Extension
            </h2>
            <p className="text-14 text-fg-muted">
              {/* Client only: the missing state shows once detection timed out in the browser. */}
              {missingExtensionText(window.location.origin)}
            </p>
          </div>
          <Button variant="primary" asChild>
            <Link href={setupHref(SETUP_CARDS.browserExtension, true)} prefetch={false}>
              Set up the Extension
            </Link>
          </Button>
        </Card>
      </PageColumn>
    );
  }

  // Final once reading stopped and the rows show the last history (or nothing was read at all).
  const done = extension === "ready" && !reading && rowsFor === history;
  const nothingNew = done && fresh.length === 0;
  const blocked = sites.filter((site) => site.state === "signed_out" || site.state === "failed");

  return (
    <PageColumn className="pb-0">
      <PageHeader title={IMPORT_TITLE} />
      {nothingNew ? (
        <Card>
          <EmptyState
            title={existing.length ? "Everything is already in LeetLog" : "No history found"}
            description={
              blocked.length
                ? `Log in to ${blocked.map((site) => SITE_NAME[site.site]).join(" and ")} to read it too.`
                : undefined
            }
            action={
              <Button variant="secondary" asChild>
                <Link href="/tracker">Open Tracker</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <ImportFilterBar
            filters={filters}
            onChange={setFilters}
            topicOptions={topicOptions}
            summary={isFiltering(filters) ? `${shown.length} of ${fresh.length}` : null}
            className="mb-3"
          />
          <p className="mb-3 flex flex-wrap items-center gap-x-1 text-13 text-fg-muted">
            Solved days come in as
            <Chip appearance="dot" tint={solveTint.Imported}>
              Imported
            </Chip>
            without Minutes: hints and time are not on LeetCode or NeetCode.
          </p>
          <Card>
            <div className="flex h-10 items-center gap-3 border-line border-b bg-surface px-4 text-12 text-fg-muted">
              <Checkbox
                label="Select all"
                checked={shown.length > 0 && shownChosen === shown.length}
                indeterminate={shownChosen > 0 && shownChosen < shown.length}
                disabled={shown.length === 0}
                onChange={toggleShown}
              />
              <span className="flex-1">Problem</span>
              <span className="hidden w-col-difficulty lg:block">Difficulty</span>
              <span className="hidden w-col-md lg:block">Topic</span>
              <span className="hidden w-col-lg lg:block">Attempts</span>
              <span className="w-4" />
            </div>
            <ul>
              {shown.map((row) => (
                <ProblemRow
                  key={row.key}
                  row={row}
                  digits={digits}
                  days={chosen.get(row.key)}
                  open={open.has(row.key)}
                  topicTint={row.facts.topic ? (topicTints[row.facts.topic] ?? null) : null}
                  onToggle={() => toggleRow(row)}
                  onToggleDay={(day) => toggleDay(row, day)}
                  onOpen={() => toggleOpen(row.key)}
                />
              ))}
              {done ? null : <SkeletonRows count={rows?.length ? 2 : 6} />}
              {done && shown.length === 0 ? (
                <li className="px-4 py-8 text-13 text-fg-muted">No problems match</li>
              ) : null}
            </ul>
          </Card>
        </>
      )}

      {existing.length && !nothingNew ? (
        <Card className="mt-4">
          <button
            type="button"
            onClick={() => setExistingOpen((value) => !value)}
            aria-expanded={existingOpen}
            className="flex h-tap w-full items-center gap-2 px-4 text-13 text-fg-muted"
          >
            {existingOpen ? (
              <ChevronDown className="size-4" strokeWidth={1.5} />
            ) : (
              <ChevronRight className="size-4" strokeWidth={1.5} />
            )}
            Already in LeetLog
            <span className="text-fg-subtle">· {plural(existing.length, "problem")}</span>
          </button>
          {existingOpen ? (
            <ul className="border-line border-t">
              {existing.map((row) => (
                <li
                  key={row.key}
                  className="flex h-10 items-center px-4 text-13 text-fg-subtle sm:pl-12"
                >
                  <ProblemName
                    name={row.facts.name}
                    number={row.facts.number}
                    digits={gutterDigits(existing.map((item) => item.facts.number))}
                    nameClassName="truncate"
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </Card>
      ) : null}

      {nothingNew ? null : (
        <>
          <div
            className={cn(
              "sticky bottom-0 z-30 mt-4 border-t bg-canvas",
              footerStuck ? "border-line" : "border-transparent",
            )}
          >
            <div className="flex min-h-16 w-full flex-wrap items-center justify-between gap-3 py-3">
              <span className="flex flex-wrap items-center gap-x-6 gap-y-1 text-13 text-fg-muted">
                {readError || importError ? (
                  <span className="text-danger">{readError ?? importError}</span>
                ) : (
                  sites.map((site) => <SiteStatus key={site.site} site={site} onRetry={start} />)
                )}
              </span>
              {readError ? (
                <Button variant="primary" className="w-full sm:w-auto" onClick={start}>
                  Read again
                </Button>
              ) : (
                <Button
                  variant="primary"
                  className="w-full sm:w-auto"
                  disabled={!done || importing !== null || total.attempts + total.additions === 0}
                  onClick={importChosen}
                >
                  {importing
                    ? importing.total > 1
                      ? `Importing ${Math.min(importing.done + 1, importing.total)} of ${importing.total}…`
                      : "Importing…"
                    : !done
                      ? "Reading history…"
                      : importError
                        ? "Retry import"
                        : importLabel(total)}
                </Button>
              )}
            </div>
          </div>
          {/* At the footer's natural place: off screen while rows scroll under the footer. */}
          <div ref={footerSentinelRef} aria-hidden />
        </>
      )}
    </PageColumn>
  );
}
