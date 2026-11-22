"use client";

import { Pencil } from "lucide-react";
import { useDemo } from "@/components/shell/demo";
import { ENTITY_HREF } from "@/lib/links";
import type { EditorKind } from "./editor-url";

/** Moves the focus to an item's name and its card into view. */
export function showEntry(name: HTMLElement) {
  name.focus({ preventScroll: true });
  name.closest("article")?.scrollIntoView({ block: "nearest" });
}

/**
 * An item's name on its card: the one thing to click to change it. A real link, so it can be
 * opened in a new tab; a plain click opens the Editor without a request.
 */
export function EntryTitle({
  kind,
  id,
  title,
  onOpen,
}: {
  kind: EditorKind;
  id: string;
  title: string;
  onOpen: (id: string) => void;
}) {
  const demo = useDemo();
  return (
    <h3 className="min-w-0 font-semibold text-16 tracking-tight">
      <a
        href={ENTITY_HREF[kind](id)}
        data-entry={id}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          onOpen(id);
        }}
        className="group/title inline-block max-w-full rounded-chip hover:underline"
      >
        <span className="sr-only">{demo ? "Open " : "Edit "}</span>
        {title}
        <Pencil
          className="ml-2 inline size-3 align-baseline text-gray-9 group-hover/title:text-gray-12"
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </a>
    </h3>
  );
}
