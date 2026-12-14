"use client";

import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/cn";
import { difficultyTint } from "@/lib/enums";
import { ENTITY_HREF } from "@/lib/links";
import { tintStyle } from "@/lib/tints";
import type { EntityKind } from "@/lib/types";
import { linkGroups, PANEL_LINKS_SHOWN } from "./group";
import { LinkGroupList } from "./more-links";
import type { LinkedEntity } from "./queries";

/** Links and backlinks of an entity (links are undirected, so they are the same set). */
export function LinksPanel({
  links,
  hide,
  actions,
  renderRemove,
}: {
  links: LinkedEntity[];
  /** Kinds shown elsewhere (in their own rows), so nothing is listed twice. */
  hide?: readonly EntityKind[];
  actions?: React.ReactNode;
  renderRemove?: (link: LinkedEntity) => React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3" aria-label="Links">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-14">Links</h3>
        {actions}
      </div>
      {linkGroups(links, PANEL_LINKS_SHOWN, hide).map((group) => (
        <div key={group.kind} className="flex flex-col gap-1">
          <h4 className="flex items-center gap-1 font-medium text-12 text-fg-muted">
            <group.icon className="size-3" strokeWidth={1.5} aria-hidden="true" />
            {group.label}
          </h4>
          <LinkGroupList group={group} className="flex flex-wrap items-center gap-1">
            {(items) =>
              items.map((item) => (
                <LinkChip
                  key={`${item.kind}:${item.id}`}
                  link={item}
                  remove={renderRemove?.(item)}
                />
              ))
            }
          </LinkGroupList>
        </div>
      ))}
    </section>
  );
}

/**
 * One linked entity: its name opens it, `remove` (a button) sits at its end. `touch`: a 44px chip
 * in a phone form, whose name does not open it (that would leave the form).
 */
export function LinkChip({
  link,
  remove,
  touch = false,
}: {
  link: LinkedEntity;
  remove?: React.ReactNode;
  touch?: boolean;
}) {
  const nameClass = cn("flex h-full min-w-0 items-center gap-1", touch ? "px-3" : "px-2");
  const name = (
    <>
      {link.kind === "topic" ? (
        <Chip tint={link.tint ?? null}>{link.title}</Chip>
      ) : (
        <>
          {link.number ? (
            <span className="font-mono text-12 text-fg-subtle tabular-nums">{link.number}</span>
          ) : null}
          <span className="truncate">{link.title}</span>
        </>
      )}
      {link.difficulty && link.difficulty in difficultyTint ? (
        <span
          className="tint-solid size-2 shrink-0 rounded-full"
          style={tintStyle(difficultyTint[link.difficulty as keyof typeof difficultyTint])}
          title={link.difficulty}
        />
      ) : null}
    </>
  );
  return (
    <li
      className={cn(
        "flex max-w-full items-center rounded-control border border-line",
        touch ? "h-tap text-14" : "h-6 text-13 hover:border-line-stronger",
      )}
    >
      {touch ? (
        <span className={nameClass}>{name}</span>
      ) : (
        <Link prefetch={false} href={ENTITY_HREF[link.kind](link.id)} className={nameClass}>
          {name}
        </Link>
      )}
      {remove}
    </li>
  );
}
