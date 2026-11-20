"use client";

import { Command as C } from "cmdk";
import { Plus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Chip } from "@/components/ui/chip";
import { CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { fieldClass } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { difficultyHue } from "@/lib/enums";
import type { Problem, Topic } from "@/lib/types";

/**
 * "Log attempt" typeahead. Picking an existing problem (including unattempted
 * catalog entries) adds an attempt to it; a new name creates the problem too.
 */
export function AddRow({
  problems,
  topics,
  attemptCounts,
  onPickExisting,
  onCreate,
}: {
  problems: Problem[];
  topics: Map<string, Topic>;
  attemptCounts: Map<string, number>;
  onPickExisting: (problem: Problem) => void;
  onCreate: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return problems
      .filter(
        (problem) =>
          problem.name.toLowerCase().includes(needle) ||
          String(problem.leetcode_number ?? "") === needle,
      )
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(needle) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(needle) ? 0 : 1;
        return aStarts - bStarts || a.name.localeCompare(b.name);
      })
      .slice(0, 8);
  }, [problems, query]);

  const exact = matches.some(
    (problem) => problem.name.toLowerCase() === query.trim().toLowerCase(),
  );

  const reset = () => {
    setQuery("");
    setOpen(false);
  };

  return (
    <C shouldFilter={false} loop className="w-full max-w-sheet">
      <Popover open={open && query.trim().length > 0} onOpenChange={setOpen}>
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
              placeholder="Log an attempt: type a problem name"
              aria-label="Log an attempt"
              className={cn(fieldClass, "h-8 pl-8")}
            />
            <span className="pointer-events-none absolute top-2 right-2 hidden sm:flex">
              <Kbd>/</Kbd>
            </span>
          </div>
        </PopoverAnchor>
        <PopoverContent
          className="w-sheet p-0"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (event.target === inputRef.current) event.preventDefault();
          }}
        >
          <CommandList>
            {matches.length ? (
              <CommandGroup heading="Existing problems">
                {matches.map((problem) => {
                  const topic = problem.topic_id ? topics.get(problem.topic_id) : null;
                  const count = attemptCounts.get(problem.id) ?? 0;
                  return (
                    <CommandItem
                      key={problem.id}
                      value={problem.id}
                      onSelect={() => {
                        onPickExisting(problem);
                        reset();
                      }}
                    >
                      <span className="truncate">{problem.name}</span>
                      {problem.leetcode_number ? (
                        <span className="text-gray-10 tabular-nums">
                          #{problem.leetcode_number}
                        </span>
                      ) : null}
                      <span className="ml-auto flex items-center gap-1">
                        {topic ? <Chip hue={topic.hue}>{topic.name}</Chip> : null}
                        {problem.difficulty ? (
                          <Chip hue={difficultyHue[problem.difficulty]}>{problem.difficulty}</Chip>
                        ) : null}
                        <span className="w-16 text-right text-12 text-gray-10">
                          {count ? `${count} attempt${count > 1 ? "s" : ""}` : "new"}
                        </span>
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ) : null}
            {!exact && query.trim() ? (
              <CommandGroup heading="New problem">
                <CommandItem
                  value="__create"
                  onSelect={() => {
                    onCreate(query.trim());
                    reset();
                  }}
                >
                  <Plus strokeWidth={1.5} />
                  Create “{query.trim()}”
                </CommandItem>
              </CommandGroup>
            ) : null}
          </CommandList>
        </PopoverContent>
      </Popover>
    </C>
  );
}
