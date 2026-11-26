"use client";

import { Command as C } from "cmdk";
import { Plus, Search } from "lucide-react";
import { type Ref, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { FirstRunBeam } from "@/components/ui/first-run-beam";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ProblemName } from "@/components/ui/problem-name";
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

/**
 * "+ Log attempt" in the Tracker's header (web; phones have the Log sheet). Opens the picker in a
 * popover under it; `/` opens it too (tracker-view.tsx). `data-log-attempt` marks the button.
 */
export function LogAttemptButton({
  ref,
  open,
  onOpenChange,
  initialQuery = "",
  disabled = false,
  hint = false,
  ...picker
}: PickerProps & {
  ref?: Ref<HTMLButtonElement>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Text from a link (`?add=167`) to start with. Writes nothing. */
  initialQuery?: string;
  /** Visible but not usable (read-only demo). */
  disabled?: boolean;
  /** The First-run hint's beam. */
  hint?: boolean;
}) {
  // A pick moves the focus to the new row; the popover must not take it back to the button.
  const picked = useRef(false);
  const done =
    <T,>(pick: (value: T) => boolean) =>
    (value: T) => {
      picked.current = pick(value);
      onOpenChange(false);
      return picked.current;
    };
  return (
    <Popover open={open && !disabled} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          ref={ref}
          variant="primary"
          className="relative"
          data-log-attempt
          disabled={disabled}
          title={disabled ? DEMO_DISABLED_HINT : undefined}
          aria-keyshortcuts="/"
        >
          <Plus strokeWidth={1.5} />
          Log attempt
          {hint ? <FirstRunBeam /> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-sheet p-0"
        align="end"
        onCloseAutoFocus={(event) => {
          if (picked.current) event.preventDefault();
          picked.current = false;
        }}
      >
        <ProblemPicker
          // A link (`?add=`) while it is open starts it again with its text.
          key={initialQuery}
          initialQuery={initialQuery}
          problems={picker.problems}
          attemptCounts={picker.attemptCounts}
          onPickExisting={done(picker.onPickExisting)}
          onPickCatalog={done(picker.onPickCatalog)}
          onCreateCustom={done(picker.onCreateCustom)}
        />
      </PopoverContent>
    </Popover>
  );
}

/**
 * Fuzzy-matches your problems and the LeetCode catalog (name or number). Your problem → new
 * attempt; catalog problem → created with number, difficulty, URL and topic; anything else →
 * custom problem.
 */
function ProblemPicker({
  initialQuery,
  problems,
  attemptCounts,
  onPickExisting,
  onPickCatalog,
  onCreateCustom,
}: PickerProps & { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [catalog, setCatalog] = useState<LeetcodeProblem[]>([]);

  useEffect(() => {
    loadLeetcodeCatalog().then(setCatalog);
  }, []);

  const {
    mine,
    catalog: fromCatalog,
    custom,
  } = useMemo(() => problemHits(query, problems, catalog), [query, problems, catalog]);
  const hits = [...mine, ...fromCatalog];
  const listed = query.trim().length > 0;
  const inputRef = useRef<HTMLInputElement>(null);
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
    <C shouldFilter={false} loop className="flex flex-col">
      <div
        className={
          listed
            ? "flex h-10 items-center gap-2 border-gray-6 border-b px-3"
            : "flex h-10 items-center gap-2 px-3"
        }
      >
        <Search className="size-4 shrink-0 text-gray-9" strokeWidth={1.5} />
        <C.Input
          ref={inputRef}
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder="Problem name or number"
          aria-label="Log an attempt"
          className="h-full w-full bg-transparent text-16 outline-none placeholder:text-gray-9 sm:text-13"
        />
      </div>
      {/* Mounted while empty too: the input's aria-controls must name an element. */}
      <CommandList hidden={!listed}>
        {mine.length ? <CommandGroup heading="Your problems">{mine.map(row)}</CommandGroup> : null}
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
    </C>
  );
}
