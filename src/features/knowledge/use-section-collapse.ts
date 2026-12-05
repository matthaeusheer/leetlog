"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ALL_OPEN,
  anyOpen,
  isOpen,
  parseSectionCollapse,
  type SectionCollapse,
  type SectionPage,
  sectionCollapseCookie,
  sectionCollapseCookieName,
  serializeSectionCollapse,
  toggleAll,
  toggleSection,
} from "@/lib/section-collapse";

/** Fired on every change, so the page re-reads its state. */
const CHANGE_EVENT = "leetlog-sections-change";
/** The state of this tab, so the toggles work even where cookies cannot be written. */
const memory = new Map<SectionPage, string>();

function readCookie(name: string): string | undefined {
  try {
    const prefix = `${name}=`;
    return document.cookie
      .split("; ")
      .find((part) => part.startsWith(prefix))
      ?.slice(prefix.length);
  } catch {
    return undefined;
  }
}

function write(page: SectionPage, state: SectionCollapse) {
  memory.set(page, serializeSectionCollapse(state));
  try {
    // biome-ignore lint/suspicious/noDocumentCookie: tiny non-sensitive preference cookie
    document.cookie = sectionCollapseCookie(page, state);
  } catch {}
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/**
 * The open and closed Topic sections of a list page, remembered per page in this browser. The
 * server renders them from the cookie (`initial`), so the first frame is right. While filtering,
 * the results start fully open and toggles there are not remembered.
 */
export function useSectionCollapse({
  page,
  initial,
  keys,
  filtering,
}: {
  page: SectionPage;
  /** The page's cookie as the server read it. */
  initial: string | undefined;
  /** The sections on the page, in order. */
  keys: string[];
  filtering: boolean;
}) {
  const raw = useSyncExternalStore(
    subscribe,
    () => memory.get(page) ?? readCookie(sectionCollapseCookieName(page)) ?? "",
    () => initial ?? "",
  );
  const stored = useMemo(() => parseSectionCollapse(raw), [raw]);

  const [transient, setTransient] = useState<SectionCollapse>(ALL_OPEN);
  const [wasFiltering, setWasFiltering] = useState(filtering);
  if (filtering !== wasFiltering) {
    setWasFiltering(filtering);
    if (filtering) setTransient(ALL_OPEN);
  }

  const state = filtering ? transient : stored;
  const set = (next: SectionCollapse) => (filtering ? setTransient(next) : write(page, next));
  return {
    state,
    isOpen: (key: string) => isOpen(state, key),
    anyOpen: anyOpen(state, keys),
    toggle: (key: string) => set(toggleSection(state, key, keys)),
    toggleAll: () => set(toggleAll(state, keys)),
  };
}
