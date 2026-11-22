"use client";

import { ArrowDown, ArrowDownUp, ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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
 * The Sort order in the filter bar. On wide screens the column headers sort, so it only shows up
 * as a pill, with a reset, once the order is not the default; on narrow ones, where most headers
 * are off-screen, it is always there.
 */
export function SortControl({ sort, onSort }: { sort: Sort; onSort: (sort: Sort) => void }) {
  const standard = isDefaultSort(sort);
  const menu = (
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
  );

  if (standard) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="sm" className="lg:hidden">
            <ArrowDownUp strokeWidth={1.5} />
            Sort
          </Button>
        </DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
    );
  }
  return (
    <div className="flex h-6 items-stretch overflow-hidden rounded-control border border-gray-6 text-12">
      <span className="flex items-center bg-gray-2 px-2 text-gray-11">Sort</span>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-1 border-gray-6 border-l px-2 font-medium text-gray-12 hover:bg-gray-3">
          {LABELS[sort.key]}
          <SortArrow desc={sort.desc} />
          <span className="sr-only">{sort.desc ? "descending" : "ascending"}</span>
        </DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
      <button
        type="button"
        aria-label="Reset sort"
        title="Newest first"
        onClick={() => onSort(DEFAULT_SORT)}
        className="flex items-center border-gray-6 border-l px-1 text-gray-10 hover:bg-gray-3 hover:text-gray-12"
      >
        <X className="size-3" strokeWidth={1.5} />
      </button>
    </div>
  );
}
