"use client";

import { ArrowDown, ArrowDownUp, ArrowUp, X } from "lucide-react";
import { useRef } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import { DEFAULT_SORT, isDefaultSort, nextSort, type Sort, type SortKey } from "./sort";

const LABELS: Record<SortKey, string> = {
  date: "Date",
  topic: "Topic",
  difficulty: "Difficulty",
  solved: "Solved?",
  name: "Name",
  time: "Minutes",
  redo: "Redo",
  solvedBefore: "Solved before?",
};

export function SortArrow({ desc, className }: { desc: boolean; className?: string }) {
  const Arrow = desc ? ArrowDown : ArrowUp;
  return (
    <Arrow aria-hidden="true" className={cn("size-3 shrink-0", className)} strokeWidth={1.5} />
  );
}

/**
 * The Sort order in the filter bar, for the widths where column headers are off-screen: a Sort
 * button that turns into a pill with a reset once the order is not the default. It is one element
 * throughout, so the keyboard focus survives the change.
 */
export function SortControl({ sort, onSort }: { sort: Sort; onSort: (sort: Sort) => void }) {
  const standard = isDefaultSort(sort);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="flex h-6 items-stretch overflow-hidden rounded-control border border-gray-6 text-12">
      {standard ? null : (
        <span className="flex items-center border-gray-6 border-r bg-gray-2 px-2 text-gray-11">
          Sort
        </span>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
          className="flex items-center gap-2 rounded-chip px-2 font-medium text-gray-12 hover:bg-gray-3 focus-visible:-outline-offset-2"
        >
          {standard ? (
            <>
              <ArrowDownUp aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
              Sort
            </>
          ) : (
            <>
              <span className="sr-only">Sort: </span>
              {LABELS[sort.key]}
              <SortArrow desc={sort.desc} />
              <span className="sr-only">{sort.desc ? "descending" : "ascending"}</span>
            </>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {(Object.keys(LABELS) as SortKey[]).map((key) => (
            <DropdownMenuItem
              key={key}
              aria-current={sort.key === key || undefined}
              onSelect={() => onSort(nextSort(sort, key))}
            >
              {LABELS[key]}
              {sort.key === key ? <SortArrow desc={sort.desc} className="ml-auto" /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {standard ? null : (
        <button
          type="button"
          aria-label="Reset sort"
          title="Newest first"
          onClick={() => {
            onSort(DEFAULT_SORT);
            triggerRef.current?.focus();
          }}
          className="flex items-center border-gray-6 border-l px-1 text-gray-10 hover:bg-gray-3 hover:text-gray-12 focus-visible:-outline-offset-2"
        >
          <X className="size-3" strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}
