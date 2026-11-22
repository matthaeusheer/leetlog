"use client";

import Link from "next/link";
import { useState } from "react";
import { ENTITY_HREF } from "@/lib/links";
import type { EntityKind } from "@/lib/types";
import { cardLinkRows } from "./group";
import type { LinkedEntity } from "./queries";

/** What an item is linked to, on its card: one row per kind, the first few and then "+N". */
export function CardLinks({ links, hide }: { links: LinkedEntity[]; hide?: EntityKind[] }) {
  const rows = cardLinkRows(links, hide);
  if (!rows.length) return null;
  return (
    <div data-card-links className="flex flex-col gap-2 border-gray-4 border-t pt-3">
      {rows.map((row) => (
        <Row key={row.kind} {...row} />
      ))}
    </div>
  );
}

function Row({ label, icon: Icon, all, shown, more }: ReturnType<typeof cardLinkRows>[number]) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="flex items-start gap-2 text-13">
      <span title={label} className="flex h-5 shrink-0 items-center text-gray-9">
        <Icon className="size-3" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <ul aria-label={label} className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
        {(expanded ? all : shown).map((link) => (
          <li key={link.linkId ?? link.id} className="flex min-w-0 max-w-full">
            <Link
              prefetch={false}
              href={ENTITY_HREF[link.kind](link.id)}
              title={link.title}
              className="truncate text-gray-12 hover:underline"
            >
              {link.number ? (
                <span className="mr-1 font-mono text-12 text-gray-10 tabular-nums">
                  {link.number}
                </span>
              ) : null}
              {link.title}
            </Link>
          </li>
        ))}
        {more ? (
          <li>
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={expanded ? `Show less, ${label}` : `+${more} more, ${label}`}
              onClick={() => setExpanded((value) => !value)}
              className="rounded-chip text-gray-11 tabular-nums hover:text-gray-12 hover:underline"
            >
              {expanded ? "Show less" : `+${more}`}
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
