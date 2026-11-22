"use client";

import { useState } from "react";
import type { LinkGroup } from "./group";

/** A group of links that starts with the first few and expands in place. */
export function useLinkGroup({ all, shown, more, label }: LinkGroup) {
  const [expanded, setExpanded] = useState(false);
  return {
    links: expanded ? all : shown,
    toggle: more ? (
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? `Show less, ${label}` : `+${more} more, ${label}`}
        onClick={() => setExpanded((value) => !value)}
        className="rounded-chip text-13 text-gray-11 tabular-nums hover:text-gray-12 hover:underline"
      >
        {expanded ? "Show less" : `+${more}`}
      </button>
    ) : null,
  };
}
