"use client";

import { Command as C } from "cmdk";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chip } from "@/components/ui/chip";
import { CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { fieldClass } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { ProblemName } from "@/components/ui/problem-name";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { difficultyTint } from "@/lib/enums";
import { fuzzyFilter } from "@/lib/fuzzy";
import { type LeetcodeProblem, loadLeetcodeCatalog } from "@/lib/knowledge/leetcode-catalog";
import type { Problem } from "@/lib/types";

type Hit =
  | { kind: "mine"; key: string; title: string; number: number | null; problem: Problem }
  | { kind: "catalog"; key: string; title: string; number: number; entry: LeetcodeProblem };

/**
 * "Log an attempt". Fuzzy-matches your problems and the LeetCode catalog
 * (name or number). Your problem → new attempt; catalog problem → created
 * with number, difficulty, URL and topic; anything else → custom problem.
 */
export function AddRow({
  disabled = false,
  prefill = null,
  onPrefilled,
  problems,
  attemptCounts,
  onPickExisting,
  onPickCatalog,
  onCreateCustom,
}: {
  /** Visible but not usable (read-only demo). */
  disabled?: boolean;
  /** Text from a link (`?add=167`): put in the field, list open, focus there. Writes nothing. */
  prefill?: string | null;
  onPrefilled?: () => void;
  problems: Problem[];
  attemptCounts: Map<string, number>;
  onPickExisting: (problem: Problem) => void;
  onPickCatalog: (entry: LeetcodeProblem) => void;
  onCreateCustom: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<LeetcodeProblem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useRef<string | null>(null);
  const expanded = open && query.trim().length > 0;

  // cmdk always sets aria-controls (the list) and aria-expanded="true", but the
  // list only exists while the popover is open: keep the attributes truthful.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    listId.current ??= input.getAttribute("aria-controls");
    if (expanded && listId.current) input.setAttribute("aria-controls", listId.current);
    else input.removeAttribute("aria-controls");
    input.setAttribute("aria-expanded", String(expanded));
  }, [expanded]);

  useEffect(() => {
    loadLeetcodeCatalog().then(setCatalog);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: once per link
  useEffect(() => {
    if (!prefill || disabled) return;
    setQuery(prefill);
    setOpen(true);
    inputRef.current?.focus();
    onPrefilled?.();
  }, [prefill]);

  const hits = useMemo<Hit[]>(() => {
    if (!query.trim()) return [];
    const mineNumbers = new Set(problems.map((problem) => problem.leetcode_number).filter(Boolean));
    const mineNames = new Set(problems.map((problem) => problem.name.toLowerCase()));
    const pool: Hit[] = [
      ...problems.map(
        (problem): Hit => ({
          kind: "mine",
          key: `mine:${problem.id}`,
          title: problem.name,
          number: problem.leetcode_number,
          problem,
        }),
      ),
      ...catalog
        .filter(
          (entry) => !mineNumbers.has(entry.number) && !mineNames.has(entry.title.toLowerCase()),
        )
        .map(
          (entry): Hit => ({
            kind: "catalog",
            key: `lc:${entry.number}`,
            title: entry.title,
            number: entry.number,
            entry,
          }),
        ),
    ];
    return fuzzyFilter(query, pool, 10);
  }, [query, problems, catalog]);

  const mine = hits.filter((hit) => hit.kind === "mine");
  const fromCatalog = hits.filter((hit) => hit.kind === "catalog");
  const exact = hits.some((hit) => hit.title.toLowerCase() === query.trim().toLowerCase());

  const reset = () => {
    setQuery("");
    setOpen(false);
  };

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
          reset();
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
    <C shouldFilter={false} loop className="w-full max-w-sheet">
      <Popover open={expanded} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="relative">
            <Plus
              className="pointer-events-none absolute top-2 left-2 size-4 text-gray-9"
              strokeWidth={1.5}
            />
            <C.Input
              ref={inputRef}
              value={query}
              onValueChange={(value) => {
                setQuery(value);
                setOpen(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") reset();
              }}
              onFocus={() => setOpen(true)}
              placeholder="Log an attempt"
              aria-label="Log an attempt"
              disabled={disabled}
              aria-disabled={disabled || undefined}
              title={disabled ? DEMO_DISABLED_HINT : undefined}
              className={cn(
                fieldClass,
                "h-8 pr-8 pl-8",
                disabled && "cursor-not-allowed opacity-60",
              )}
            />
            <span className="pointer-events-none absolute top-2 right-2 hidden sm:flex">
              <Kbd>/</Kbd>
            </span>
          </div>
        </PopoverAnchor>
        <PopoverContent
          className="w-sheet p-0"
          align="end"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (event.target === inputRef.current) event.preventDefault();
          }}
        >
          <CommandList>
            {mine.length ? (
              <CommandGroup heading="Your problems">{mine.map(row)}</CommandGroup>
            ) : null}
            {fromCatalog.length ? (
              <CommandGroup heading="LeetCode">{fromCatalog.map(row)}</CommandGroup>
            ) : null}
            {!exact && query.trim() ? (
              <CommandGroup heading={hits.length ? undefined : "No match"}>
                <CommandItem
                  value="__custom"
                  onSelect={() => {
                    onCreateCustom(query.trim());
                    reset();
                  }}
                >
                  <Plus strokeWidth={1.5} />
                  <span className="truncate">Add “{query.trim()}” as a custom problem</span>
                </CommandItem>
              </CommandGroup>
            ) : null}
          </CommandList>
        </PopoverContent>
      </Popover>
    </C>
  );
}
