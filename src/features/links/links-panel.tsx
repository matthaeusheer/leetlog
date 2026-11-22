"use client";

import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { difficultyTint } from "@/lib/enums";
import { ENTITY_HREF } from "@/lib/links";
import { tintStyle } from "@/lib/tints";
import { type LinkGroup, linkGroups, PANEL_LINKS_SHOWN } from "./group";
import { useLinkGroup } from "./more-links";
import type { LinkedEntity } from "./queries";

/** Links and backlinks of an entity (links are undirected, so they are the same set). */
export function LinksPanel({
  links,
  actions,
  renderRemove,
}: {
  links: LinkedEntity[];
  actions?: React.ReactNode;
  renderRemove?: (link: LinkedEntity) => React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3" aria-label="Links">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-14">Links</h3>
        {actions}
      </div>
      {linkGroups(links, PANEL_LINKS_SHOWN).map((group) => (
        <Group key={group.kind} group={group} renderRemove={renderRemove} />
      ))}
    </section>
  );
}

function Group({
  group,
  renderRemove,
}: {
  group: LinkGroup;
  renderRemove?: (link: LinkedEntity) => React.ReactNode;
}) {
  const { links, toggle } = useLinkGroup(group);
  const { icon: Icon, label } = group;
  return (
    <div className="flex flex-col gap-1">
      <h4 className="flex items-center gap-1 font-medium text-12 text-gray-11">
        <Icon className="size-3" strokeWidth={1.5} aria-hidden="true" />
        {label}
      </h4>
      <ul className="flex flex-wrap items-center gap-1">
        {links.map((item) => (
          <li
            key={`${item.kind}:${item.id}`}
            className="flex h-6 max-w-full items-center rounded-control border border-gray-6 text-13 hover:border-gray-8"
          >
            <Link
              prefetch={false}
              href={ENTITY_HREF[item.kind](item.id)}
              className="flex h-full min-w-0 items-center gap-1 px-2"
            >
              {item.kind === "topic" ? (
                <Chip tint={item.tint ?? null}>{item.title}</Chip>
              ) : (
                <>
                  {item.number ? (
                    <span className="font-mono text-12 text-gray-10 tabular-nums">
                      {item.number}
                    </span>
                  ) : null}
                  <span className="truncate">{item.title}</span>
                </>
              )}
              {item.difficulty && item.difficulty in difficultyTint ? (
                <span
                  className="tint-solid size-2 shrink-0 rounded-full"
                  style={tintStyle(difficultyTint[item.difficulty as keyof typeof difficultyTint])}
                  title={item.difficulty}
                />
              ) : null}
            </Link>
            {renderRemove?.(item)}
          </li>
        ))}
        {toggle ? <li className="px-2">{toggle}</li> : null}
      </ul>
    </div>
  );
}
