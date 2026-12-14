import type { LibraryKind } from "@/lib/library/content";

export const KIND_LABEL: Record<LibraryKind, string> = { template: "Template", pattern: "Pattern" };

/** The user's own list a kind of item is copied into, as its path segment and its word. */
export const KIND_LIST: Record<LibraryKind, "templates" | "patterns"> = {
  template: "templates",
  pattern: "patterns",
};

/** Templates first (the tool), then Patterns (when to reach for it), each by title. */
export function compareItems(
  first: { kind: LibraryKind; title: string },
  second: { kind: LibraryKind; title: string },
): number {
  if (first.kind !== second.kind) return first.kind === "template" ? -1 : 1;
  return first.title.localeCompare(second.title);
}
