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
import { type LeetcodeProblem, loadLeetcodeCatalog } from "@/lib/knowledge/leetcode-catalog";
import type { Problem } from "@/lib/types";
import { type Hit, problemHits } from "./problem-hits";

/** A pick returns whether it started a Draft attempt (false: the Problem limit stopped it). */
type PickerProps = {
  problems: Problem[];
  attemptCounts: Map<string, number>;
  onPickExisting: (problem: Problem) => boolean;
  onPickCatalog: (entry: LeetcodeProblem) => boolean;
  onCreateCustom: (name: string) => boolean;
};

/** The morph (docs/design.md, Motion). */
const MORPH_MS = 150;
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
/** The field's widest (the `sheet` token) and its least gap to the page title. */
const FIELD_REM = 32;
const TITLE_GAP_PX = 12;

/**
 * "+ Log attempt" in the Tracker's header (web; phones have the Log sheet). Activated, the button
 * morphs into the search field in place: it grows leftward from its right edge, keeps its icon and
 * takes the focus, with the results right under it. Esc, leaving it empty, or a pick morphs it
 * back. `/` opens it too (tracker-view.tsx). `data-log-attempt` marks the button.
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

  const done =
    <T,>(pick: (value: T) => boolean) =>
    (value: T) => {
      const started = pick(value);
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
        aria-expanded={active}
        // Under the field while it is open: the focus can come back to it, the pointer cannot.
        tabIndex={shown ? -1 : undefined}
        className={shown ? "opacity-0" : undefined}
        onClick={() => onOpenChange(true)}
      >
        <Plus strokeWidth={1.5} />
        Log attempt
        {spotlight ? <Spotlight /> : null}
      </Button>
      {shown ? (
        <MorphField
          // A link (`?add=`) while it is open starts it again with its text.
          key={initialQuery}
          button={button}
          open={active}
          openSeq={openSeq}
          onCollapsed={() => setShown(false)}
          onClose={(returnFocus) => {
            if (returnFocus) button.current?.focus();
            onOpenChange(false);
          }}
          initialQuery={initialQuery}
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
  const title = button.closest("[data-page-header]")?.querySelector("h1");
  const left = title ? title.getBoundingClientRect().right + TITLE_GAP_PX : 0;
  return Math.max(button.offsetWidth, Math.min(FIELD_REM * rem, right - left));
}

/** From the button's look to the field's: same box, so the first frame is the button. */
function morphFrames(from: HTMLElement, to: HTMLElement, toWidth: number): Keyframe[] {
  const a = getComputedStyle(from);
  const b = getComputedStyle(to);
  return [
    {
      width: `${from.offsetWidth}px`,
      backgroundColor: a.backgroundColor,
      borderColor: a.backgroundColor,
      color: a.color,
    },
    {
      width: `${toWidth}px`,
      backgroundColor: b.backgroundColor,
      borderColor: b.borderColor,
      color: b.color,
    },
  ];
}

/**
 * The open state: the field, laid over the button and anchored to its right edge, and the results
 * under it. Fuzzy-matches your problems and the LeetCode catalog (name or number). Your problem →
 * new attempt; catalog problem → created with number, difficulty, URL and topic; anything else →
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
  const [catalog, setCatalog] = useState<LeetcodeProblem[]>([]);
  const field = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const morph = useRef<Animation | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const collapsed = useRef(onCollapsed);
  collapsed.current = onCollapsed;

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
    const grow = to.animate(morphFrames(from, to, target), {
      duration: MORPH_MS,
      easing: EASE_OUT,
    });
    const fade = inputRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: MORPH_MS,
      easing: EASE_OUT,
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
    morph.current?.cancel();
    const shrink = to.animate(morphFrames(from, to, to.offsetWidth).reverse(), {
      duration: MORPH_MS,
      easing: EASE_OUT,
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

  const {
    mine,
    catalog: fromCatalog,
    custom,
  } = useMemo(() => problemHits(query, problems, catalog), [query, problems, catalog]);
  const hits = [...mine, ...fromCatalog];
  const listed = open && focused && query.trim().length > 0;
  // cmdk hard-codes aria-expanded="true"; keep it truthful.
  useEffect(() => {
    inputRef.current?.setAttribute("aria-expanded", String(listed));
  }, [listed]);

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
      loop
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
          onBlur={() => {
            // Another window or tab is not leaving it.
            if (!document.hasFocus()) return;
            setFocused(false);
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
        <CommandList onMouseDown={(event) => event.preventDefault()}>
          {mine.length ? (
            <CommandGroup heading="Your problems">{mine.map(row)}</CommandGroup>
          ) : null}
          {fromCatalog.length ? (
            <CommandGroup heading="LeetCode">{fromCatalog.map(row)}</CommandGroup>
          ) : null}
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
