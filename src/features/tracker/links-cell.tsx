"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { KindLinkRows, useStoredLinks } from "@/features/links/editable-links";
import type { LinkedEntity } from "@/features/links/queries";
import { joinFields, useSuggestions } from "@/features/links/use-suggestions";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { ENTITY_KINDS } from "@/lib/entity-kinds";
import type { Attempt, Problem } from "@/lib/types";
import { cellTriggerClass } from "./cells";
import { linkSummary, PROBLEM_LINK_ROWS, rowLinks } from "./problem-links";

/**
 * A Problem's Templates and Patterns in its Tracker row: the first as a small chip, then "+N"; a
 * quiet "+" while there are none. Click or Enter opens the same rows as Problem details (pickers
 * and Suggested links) in a popover. Off while the Problem is not saved yet (it has no id to link).
 */
export function LinksCell({
  cell,
  problem,
  attempts,
  links,
  onChange,
  disabled = false,
}: {
  cell: string;
  problem: Problem;
  /** Its attempts: their reflections feed the Suggested links. */
  attempts: Attempt[];
  links: LinkedEntity[];
  onChange: (links: LinkedEntity[]) => void;
  disabled?: boolean;
}) {
  const demo = useDemo();
  const [open, setOpen] = useState(false);
  const { first, more } = linkSummary(links);
  // Nothing to read in the demo when there are no links.
  const off = disabled || (demo && !first);
  const Icon = ENTITY_KINDS.find(({ kind }) => kind === first?.kind)?.icon;
  return (
    <Popover open={open && !off} onOpenChange={setOpen}>
      <PopoverTrigger
        data-cell={cell}
        disabled={off}
        aria-disabled={off || undefined}
        title={demo && off ? DEMO_DISABLED_HINT : undefined}
        className={cn(cellTriggerClass, "group/links gap-1", off && "cursor-not-allowed")}
      >
        <span className="sr-only">Links: {first ? "" : "none"}</span>
        {first ? (
          <>
            <span className="flex h-5 min-w-0 items-center gap-1 rounded-chip border border-gray-6 px-1 text-12 text-gray-12">
              {Icon ? (
                <Icon className="size-3 shrink-0 text-gray-10" strokeWidth={1.5} aria-hidden />
              ) : null}
              <span className="truncate">{first.title}</span>
            </span>
            {more ? (
              <span className="shrink-0 text-12 text-gray-11 tabular-nums">+{more}</span>
            ) : null}
          </>
        ) : off ? null : (
          <Plus
            aria-hidden
            className="size-4 text-gray-9 opacity-0 group-hover/problem:opacity-100 group-focus-visible/links:opacity-100 group-aria-expanded/links:opacity-100"
            strokeWidth={1.5}
          />
        )}
      </PopoverTrigger>
      <PopoverContent className="w-popover p-3" align="start">
        <LinksEditor
          problem={problem}
          attempts={attempts}
          initial={rowLinks(links)}
          onChange={onChange}
        />
      </PopoverContent>
    </Popover>
  );
}

/** Mounted only while the popover is open: Suggested links are asked for then, not per row. */
function LinksEditor({
  problem,
  attempts,
  initial,
  onChange,
}: {
  problem: Problem;
  attempts: Attempt[];
  initial: LinkedEntity[];
  onChange: (links: LinkedEntity[]) => void;
}) {
  const state = useStoredLinks({ kind: "problem", id: problem.id }, initial, onChange);
  const topics = problem.topic_id ? [problem.topic_id] : [];
  const suggestions = useSuggestions({
    kind: "problem",
    id: problem.id,
    title: problem.name,
    text: joinFields(...attempts.map((attempt) => attempt.reflection)),
    number: problem.leetcode_number,
    topicIds: topics,
    links: state.links.map(({ kind, id }) => ({ kind, id })),
  });
  return (
    <KindLinkRows
      state={state}
      rows={PROBLEM_LINK_ROWS}
      topics={topics}
      suggestions={suggestions}
    />
  );
}
