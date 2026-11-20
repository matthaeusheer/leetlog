"use client";

import { BookOpen, Hash, Lightbulb, Table2 } from "lucide-react";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { difficultyHue } from "@/lib/enums";
import { ENTITY_HREF, type EntityRef } from "@/lib/links";
import type { EntityKind } from "@/lib/types";
import type { LinkedEntity } from "./queries";

const GROUPS: { kind: EntityKind; label: string; icon: typeof Table2 }[] = [
  { kind: "problem", label: "Problems", icon: Table2 },
  { kind: "template", label: "Templates", icon: BookOpen },
  { kind: "pattern", label: "Patterns", icon: Lightbulb },
  { kind: "topic", label: "Topics", icon: Hash },
];

export function backlinkSummary(links: LinkedEntity[]) {
  const counts = GROUPS.map(({ kind, label }) => {
    const count = links.filter((link) => link.kind === kind).length;
    return count
      ? `${count} ${count === 1 ? label.slice(0, -1).toLowerCase() : label.toLowerCase()}`
      : null;
  }).filter(Boolean);
  return counts.length ? `Linked to ${counts.join(" · ")}` : "No links yet";
}

/** Links and backlinks of an entity (links are undirected, so they are the same set). */
export function LinksPanel({
  self,
  links,
  title = "Links",
  actions,
  renderRemove,
}: {
  self: EntityRef;
  links: LinkedEntity[];
  title?: string;
  actions?: React.ReactNode;
  renderRemove?: (link: LinkedEntity) => React.ReactNode;
}) {
  void self;
  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold text-16">{title}</h2>
          <p className="text-12 text-gray-11">{backlinkSummary(links)}</p>
        </div>
        {actions}
      </div>
      {GROUPS.map(({ kind, label, icon: Icon }) => {
        const items = links.filter((link) => link.kind === kind);
        if (!items.length) return null;
        return (
          <div key={kind} className="flex flex-col gap-1">
            <h3 className="flex items-center gap-1 font-medium text-12 text-gray-11">
              <Icon className="size-3" strokeWidth={1.5} />
              {label}
            </h3>
            <ul className="flex flex-wrap gap-1">
              {items.map((item) => (
                <li
                  key={`${item.kind}:${item.id}`}
                  className="group/link flex h-6 items-center rounded-control border border-gray-6 text-13 hover:border-gray-8"
                >
                  <Link
                    href={ENTITY_HREF[item.kind](item.id, item.slug)}
                    className="flex h-full items-center gap-1 px-2"
                  >
                    {item.kind === "topic" && item.hue ? (
                      <Chip hue={item.hue}>{item.title}</Chip>
                    ) : (
                      <span>{item.title}</span>
                    )}
                    {item.number ? (
                      <span className="text-12 text-gray-10 tabular-nums">#{item.number}</span>
                    ) : null}
                    {item.difficulty && item.difficulty in difficultyHue ? (
                      <span
                        className={`size-2 rounded-full ${dotClass[item.difficulty as keyof typeof dotClass]}`}
                        title={item.difficulty}
                      />
                    ) : null}
                  </Link>
                  {renderRemove?.(item)}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

const dotClass = {
  Easy: "bg-green-solid",
  Medium: "bg-amber-solid",
  Hard: "bg-red-solid",
} as const;
