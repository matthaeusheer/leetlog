"use client";

import { Command as C } from "cmdk";
import { Plus } from "lucide-react";
import {
  type Ref,
  type RefObject,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { ProblemName } from "@/components/ui/problem-name";
import { Spotlight } from "@/components/ui/spotlight";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { difficultyTint } from "@/lib/enums";
import {
  type LeetcodeProblem,
  loadedLeetcodeCatalog,
  loadLeetcodeCatalog,
} from "@/lib/knowledge/leetcode-catalog";
import type { Problem } from "@/lib/types";
import { type Hit, problemHits } from "./problem-hits";
import { useListWindow } from "./use-list-window";

/** A pick returns whether it started a Draft attempt (false: the Problem limit stopped it). */
type PickerProps = {
  problems: Problem[];
  attemptCounts: Map<string, number>;
  onPickExisting: (problem: Problem) => boolean;
  onPickCatalog: (entry: LeetcodeProblem) => boolean;
  onCreateCustom: (name: string) => boolean;
};

/** The morph (docs/design.md, Motion); its easing and widest width are tokens (tokens.css). */
const MORPH_MS = 150;
const TITLE_GAP_PX = 12;
const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const easeOut = () => token("--ease-out") || "ease-out";

/**
 * "+ Log attempt" in the Tracker's header (web; phones have the Log sheet). Activated, the button
 * morphs into the search field in place: it grows leftward from its right edge, keeps its icon and
 * takes the focus, with the results right under it. Esc, leaving it empty, or a pick morphs it
 * back. `/` opens it too (tracker-view.tsx). `data-log-attempt` marks the button. Opening it ends
 * its Spotlight at once.
 */
export function LogAttemptButton({
  ref,
  open,
  openSeq = 0,
  onOpenChange,
  initialQuery = "",
  disabled = false,
  spotlight = false,
  ...picker
}: PickerProps & {
  ref?: Ref<HTMLButtonElement>;
  open: boolean;
  /** Bumped on every request to open, so `/` focuses a field that is already open. */
  openSeq?: number;
  onOpenChange: (open: boolean) => void;
  /** Text from a link (`?add=167`) to start with. Writes nothing. */
  initialQuery?: string;
  /** Visible but not usable (read-only demo). */
  disabled?: boolean;
  /** The Spotlight (GLOSSARY.md). */
  spotlight?: boolean;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => button.current as HTMLButtonElement);
  const active = open && !disabled;
  // Stays true while the field morphs back, so the button only shows once it is a button again.
  const [shown, setShown] = useState(active);
  if (active && !shown) setShown(true);
  // The text it opened with; kept while it morphs back, so closing does not start it again.
  const [startQuery, setStartQuery] = useState(initialQuery);
  if (active && startQuery !== initialQuery) setStartQuery(initialQuery);
  // Opened once (`/` included), the Spotlight is over for this visit.
  const [opened, setOpened] = useState(active);
  if (active && !opened) setOpened(true);

  // Loaded ahead, so the list is there on the field's first frame.
  useEffect(() => {
    if (!disabled) void loadLeetcodeCatalog();
  }, [disabled]);

  const done =
    <T,>(pick: (value: T) => boolean) =>
    (value: T) => {
      const started = pick(value);
      // Not started (the Problem limit's dialog opens): the focus waits on the button, not in the
      // field that goes.
      if (!started) button.current?.focus();
      onOpenChange(false);
      return started;
    };
  return (
    <div className="relative">
      <Button
        ref={button}
        variant="primary"
        data-log-attempt
        disabled={disabled}
        title={disabled ? DEMO_DISABLED_HINT : undefined}
        aria-keyshortcuts="/"
        // Under the field while it is open: the focus can come back to it, the pointer cannot.
        tabIndex={shown ? -1 : undefined}
        className={shown ? "opacity-0" : undefined}
        onClick={() => onOpenChange(true)}
      >
        <Plus strokeWidth={1.5} />
        Log attempt
        {spotlight && !opened ? <Spotlight /> : null}
      </Button>
      {shown ? (
        <MorphField
          // A link (`?add=`) while it is open starts it again with its text.
          key={startQuery}
          button={button}
          open={active}
          openSeq={openSeq}
          onCollapsed={() => setShown(false)}
          onClose={(returnFocus) => {
            if (returnFocus) button.current?.focus();
            onOpenChange(false);
          }}
          initialQuery={startQuery}
          problems={picker.problems}
          attemptCounts={picker.attemptCounts}
          onPickExisting={done(picker.onPickExisting)}
          onPickCatalog={done(picker.onPickCatalog)}
          onCreateCustom={done(picker.onCreateCustom)}
        />
      ) : null}
    </div>
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How wide the field opens: the `sheet` width, but never over the page title. */
function fieldWidth(button: HTMLElement) {
  const right = button.getBoundingClientRect().right;
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  // The `sheet` width, e.g. "32rem".
  const widest = (Number.parseFloat(token("--spacing-sheet")) || 32) * rem;
  const title = button.closest("[data-page-header]")?.querySelector("h1");
  const left = title ? title.getBoundingClientRect().right + TITLE_GAP_PX : 0;
  return Math.max(button.offsetWidth, Math.min(widest, right - left));
}

/** The button's look, as a frame: the morph starts and ends on it. */
function buttonLook(button: HTMLElement): Keyframe {
  const style = getComputedStyle(button);
  return {
    width: `${button.offsetWidth}px`,
    backgroundColor: style.backgroundColor,
    borderColor: style.backgroundColor,
    color: style.color,
  };
}

/** How the field looks right now (mid-morph included), as a frame. */
function fieldLook(field: HTMLElement, width = field.getBoundingClientRect().width): Keyframe {
  const style = getComputedStyle(field);
  return {
    width: `${width}px`,
    backgroundColor: style.backgroundColor,
    borderColor: style.borderColor,
    color: style.color,
  };
}

/**
 * The open state: the field, laid over the button and anchored to its right edge, and the results
 * under it. Empty, it lists every problem from LeetCode #1 up (a page at a time); typed, it
 * fuzzy-matches your problems and the LeetCode catalog (name or number). Your problem → new
 * attempt; catalog problem → created with number, difficulty, URL and topic; anything else →
 * custom problem.
 */
function MorphField({
  button,
  open,
  openSeq,
  onClose,
  onCollapsed,
  initialQuery,
  problems,
  attemptCounts,
  onPickExisting,
  onPickCatalog,
  onCreateCustom,
}: PickerProps & {
  button: RefObject<HTMLButtonElement | null>;
  /** False: morph back, then `onCollapsed`. */
  open: boolean;
  openSeq: number;
  /** Esc (focus back to the button) or leaving it empty. */
  onClose: (returnFocus: boolean) => void;
  onCollapsed: () => void;
  initialQuery: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [focused, setFocused] = useState(true);
  const [catalog, setCatalog] = useState<LeetcodeProblem[]>(loadedLeetcodeCatalog);
  const field = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const morph = useRef<Animation | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const collapsed = useRef(onCollapsed);
  useEffect(() => {
    collapsed.current = onCollapsed;
  });

  useEffect(() => {
    loadLeetcodeCatalog().then(setCatalog);
  }, []);

  // Opens: measured and set before the first paint, then grown from the button.
  useLayoutEffect(() => {
    const from = button.current;
    const to = field.current;
    if (!from || !to) return;
    const target = fieldWidth(from);
    to.style.width = `${target}px`;
    setWidth(target);
    if (reducedMotion()) return;
    const easing = easeOut();
    // Same box as the button on the first frame.
    const grow = to.animate([buttonLook(from), fieldLook(to, target)], {
      duration: MORPH_MS,
      easing,
    });
    const fade = inputRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: MORPH_MS,
      easing,
    });
    morph.current = grow;
    // The next measure must see the field's own look, not a frame of this.
    return () => {
      grow.cancel();
      fade?.cancel();
    };
  }, [button]);

  // Closes: shrinks back into the button, then hands over to it. Opened again on the way: the
  // field as it was, with the focus.
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
      return;
    }
    const from = button.current;
    const to = field.current;
    if (!from || !to || reducedMotion()) {
      collapsed.current();
      return;
    }
    // From where it is: closed while still growing, it turns back without a jump.
    const now = fieldLook(to);
    morph.current?.cancel();
    const shrink = to.animate([now, buttonLook(from)], {
      duration: MORPH_MS,
      easing: easeOut(),
      fill: "forwards",
    });
    const fade = inputRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: MORPH_MS / 2,
      fill: "forwards",
    });
    shrink.onfinish = () => collapsed.current();
    return () => {
      shrink.onfinish = null;
      shrink.cancel();
      fade?.cancel();
    };
  }, [open, button]);

  // `/` again while it is open (and the focus elsewhere).
  useEffect(() => {
    if (openSeq) inputRef.current?.focus();
  }, [openSeq]);

  const { browsing, hits, custom } = useMemo(
    () => problemHits(query, problems, catalog),
    [query, problems, catalog],
  );
  const page = useListWindow(hits.length, browsing);
  const listed = open && focused && (hits.length > 0 || custom !== null);
  // cmdk hard-codes aria-expanded="true"; keep it truthful.
  useEffect(() => {
    inputRef.current?.setAttribute("aria-expanded", String(listed));
  }, [listed]);

  // Typed: a handful of hits, in two groups.
  const mine = browsing ? [] : hits.filter((hit) => hit.kind === "mine");
  const fromCatalog = browsing ? [] : hits.filter((hit) => hit.kind === "catalog");

  const row = (hit: Hit) => {
    const difficulty = hit.kind === "mine" ? hit.problem.difficulty : hit.entry.difficulty;
    const count = hit.kind === "mine" ? (attemptCounts.get(hit.problem.id) ?? 0) : 0;
    return (
      <CommandItem
        key={hit.key}
        value={hit.key}
        onSelect={() => {
          if (hit.kind === "mine") onPickExisting(hit.problem);
          else onPickCatalog(hit.entry);
        }}
      >
        <ProblemName name={hit.title} number={hit.number} className="flex-1" />
        {difficulty ? (
          <Chip appearance="text" tint={difficultyTint[difficulty]}>
            {difficulty}
          </Chip>
        ) : null}
        <span className="w-16 text-right text-12 text-gray-10 tabular-nums">
          {count ? `${count}×` : ""}
        </span>
      </CommandItem>
    );
  };

  return (
    <C
      shouldFilter={false}
      // Not while browsing: up from #1 would land on the last row rendered so far.
      loop={!browsing}
      data-overlay
      className={cn("absolute top-0 right-0 z-50", !open && "pointer-events-none")}
      style={width ? { width } : undefined}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        onClose(true);
      }}
    >
      <div
        ref={field}
        className={cn(
          "ml-auto flex h-8 items-center gap-2 rounded-control border bg-gray-1 px-3 text-gray-9",
          focused && open ? "border-accent" : "border-gray-6 hover:border-gray-7",
        )}
      >
        <Plus className="size-4 shrink-0" strokeWidth={1.5} />
        <C.Input
          ref={inputRef}
          autoFocus
          readOnly={!open}
          value={query}
          onValueChange={setQuery}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            // Another window or tab is not leaving it.
            if (!document.hasFocus()) return;
            setFocused(false);
            // Esc or a pick that did not start already closed it, focusing the button.
            if (event.relatedTarget === button.current) return;
            if (open && query.trim() === "") onClose(false);
          }}
          placeholder="Problem name or number"
          aria-label="Log an attempt"
          className="h-full min-w-0 flex-1 bg-transparent text-16 text-gray-12 outline-none placeholder:text-gray-9 sm:text-14"
        />
      </div>
      {/* Mounted while empty too: the input's aria-controls must name an element. A press in it
          keeps the focus in the field. */}
      <div
        hidden={!listed}
        className="absolute top-full right-0 left-0 mt-1 animate-pop-in rounded-card bg-gray-1 shadow-popover"
      >
        <CommandList ref={page.root} onMouseDown={(event) => event.preventDefault()}>
          {browsing ? (
            <CommandGroup>
              {hits.slice(0, page.count).map(row)}
              <div ref={page.sentinel} aria-hidden />
            </CommandGroup>
          ) : (
            <>
              {mine.length ? (
                <CommandGroup heading="Your problems">{mine.map(row)}</CommandGroup>
              ) : null}
              {fromCatalog.length ? (
                <CommandGroup heading="LeetCode">{fromCatalog.map(row)}</CommandGroup>
              ) : null}
            </>
          )}
          {custom ? (
            <CommandGroup heading={hits.length ? undefined : "No match"}>
              <CommandItem value="__custom" onSelect={() => onCreateCustom(custom)}>
                <Plus strokeWidth={1.5} />
                <span className="truncate">Add “{custom}” as a custom problem</span>
              </CommandItem>
            </CommandGroup>
          ) : null}
        </CommandList>
      </div>
    </C>
  );
}
