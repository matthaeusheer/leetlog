"use client";

import { ListChevronsDownUp, ListChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * The Filter bar's Collapse all / Expand all for the Topic sections (Templates, Patterns, Library).
 * The label says what a click does; both labels share one grid cell, so the width never changes.
 */
export function CollapseAllButton({
  expanded,
  onToggle,
  controls,
}: {
  /** Any section is open: the click collapses all. */
  expanded: boolean;
  onToggle: () => void;
  /** Id of the element holding the sections. */
  controls: string;
}) {
  const Icon = expanded ? ListChevronsDownUp : ListChevronsUpDown;
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onToggle}
      data-collapse-all
    >
      <Icon aria-hidden="true" strokeWidth={1.5} />
      <span className="grid justify-items-center">
        <span
          className={expanded ? "col-start-1 row-start-1" : "invisible col-start-1 row-start-1"}
        >
          Collapse all
        </span>
        <span
          className={expanded ? "invisible col-start-1 row-start-1" : "col-start-1 row-start-1"}
        >
          Expand all
        </span>
      </span>
    </Button>
  );
}
