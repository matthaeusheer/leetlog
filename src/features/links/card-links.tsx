"use client";

import Link from "next/link";
import { ENTITY_HREF } from "@/lib/links";
import type { EntityKind } from "@/lib/types";
import { CARD_LINKS_SHOWN, linkGroups } from "./group";
import { LinkGroupList } from "./more-links";
import type { LinkedEntity } from "./queries";

/** What an item is linked to, on its card: one row per kind, the first few and then "+N". */
export function CardLinks({ links, hide }: { links: LinkedEntity[]; hide?: EntityKind[] }) {
  const groups = linkGroups(links, CARD_LINKS_SHOWN, hide);
  if (!groups.length) return null;
  return (
    <div data-card-links className="flex flex-col gap-2 border-line-faint border-t pt-3">
      {groups.map((group) => (
        <div key={group.kind} className="flex items-start gap-2 text-13">
          <span title={group.label} className="flex h-5 shrink-0 items-center text-fg-faint">
            <group.icon className="size-3" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <LinkGroupList group={group} className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
            {(links) =>
              links.map((link) => (
                <li key={link.id} className="flex min-w-0 max-w-full">
                  <Link
                    prefetch={false}
                    href={ENTITY_HREF[link.kind](link.id)}
                    title={link.title}
                    className="truncate text-fg hover:underline"
                  >
                    {link.number ? (
                      <span className="mr-1 font-mono text-12 text-fg-subtle tabular-nums">
                        {link.number}
                      </span>
                    ) : null}
                    {link.title}
                  </Link>
                </li>
              ))
            }
          </LinkGroupList>
        </div>
      ))}
    </div>
  );
}
