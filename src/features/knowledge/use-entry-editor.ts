"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useConfirm } from "@/components/ui/confirm";
import { type EditorKind, readEditor, withEditor } from "./editor-url";

function preventUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
}

/** Marks a history entry whose previous entry is this Overview without the Editor. */
const OVER_OVERVIEW = "leetlogEditor";

/** What the Overview must show before the Editor closes after a write. */
export type Settled = { id: string } & ({ version: string } | { gone: true } | { added: true });

export type EntryEditor = {
  /** What is open: an id, `NEW_ENTRY` or null. */
  target: string | null;
  open: (target: string) => void;
  /** Shows another item in the Editor, in place of this one (a link inside the Editor). */
  switchTo: (target: string) => void;
  /**
   * Closes; with unsaved changes it asks first, unless `force`. `expect`: close only if that is
   * still what is open. `settled`: after a write, stay until the Overview shows it.
   */
  close: (options?: {
    force?: boolean;
    expect?: string | null;
    settled?: Settled;
  }) => Promise<void>;
  /** True when nothing is unsaved or the user agreed to lose it. */
  mayLeave: () => Promise<boolean>;
  /** The open form reports whether it holds unsaved changes. */
  setDirty: (dirty: boolean) => void;
  /** An item just stored: shown once the refreshed list has it. */
  reveal: RefObject<string | null>;
};

/**
 * Which item is open in the Editor lives in the URL, changed with the History API only: the
 * Overview already has the data, so opening and closing need no request. The entry behind an
 * open Editor is always this Overview, so Back (and closing) stays on the page and unsaved
 * changes can be asked about.
 */
export function useEntryEditor<T extends { id: string }>(
  kind: EditorKind,
  items: T[],
  versionOf: (item: T) => string,
): EntryEditor {
  const search = useSearchParams();
  const pathname = usePathname();
  const confirm = useConfirm();
  const wanted = readEditor(new URLSearchParams(search), kind);
  // What is shown trails the URL: with unsaved changes it stays until the user decides, and
  // after a write until the list shows it.
  const [target, setTarget] = useState(wanted);
  const dirty = useRef(false);
  const markDirty = useCallback((value: boolean) => {
    dirty.current = value;
    if (value) window.addEventListener("beforeunload", preventUnload);
    else window.removeEventListener("beforeunload", preventUnload);
  }, []);
  const asking = useRef(false);
  const reveal = useRef<string | null>(null);
  const settling = useRef<{ settled: Settled; until: number } | null>(null);
  const [tick, setTick] = useState(0);

  const url = useCallback(
    (next: string | null) => `${pathname}${withEditor(window.location.search, kind, next)}`,
    [kind, pathname],
  );
  const push = useCallback(
    (next: string) => {
      reveal.current = null;
      window.history.pushState({ [OVER_OVERVIEW]: true }, "", url(next));
    },
    [url],
  );
  const switchTo = useCallback(
    (next: string) => window.history.replaceState({ [OVER_OVERVIEW]: true }, "", url(next)),
    [url],
  );

  // Arriving with an item open (a link from another page, a bookmark, an old address): put the
  // Overview behind it, so Back closes the Editor here instead of leaving the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on arrival
  useEffect(() => {
    if (wanted === null || window.history.state?.[OVER_OVERVIEW]) return;
    window.history.replaceState(null, "", url(null));
    window.history.pushState({ [OVER_OVERVIEW]: true }, "", url(wanted));
  }, []);

  const mayLeave = useCallback(async () => {
    if (!dirty.current) return true;
    if (asking.current) return false;
    asking.current = true;
    const ok = await confirm({
      title: "Discard changes?",
      description: "Your edits have not been saved.",
      confirmLabel: "Discard",
    });
    asking.current = false;
    if (ok) markDirty(false);
    return ok;
  }, [confirm, markDirty]);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const isSettled = useCallback(
    (settled: Settled) => {
      const item = itemsRef.current.find((candidate) => candidate.id === settled.id);
      if ("gone" in settled) return !item;
      if ("added" in settled) return Boolean(item);
      return Boolean(item) && versionOf(item as T) === settled.version;
    },
    [versionOf],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: `items` and `tick` re-check a write
  useEffect(() => {
    if (wanted === target) return;
    // A URL the router has not caught up with yet (two history calls in a row): wait for it.
    if (wanted !== readEditor(new URLSearchParams(window.location.search), kind)) return;
    const pending = settling.current;
    if (pending && wanted === null && !isSettled(pending.settled) && Date.now() < pending.until) {
      const timer = setTimeout(() => setTick((value) => value + 1), 150);
      return () => clearTimeout(timer);
    }
    settling.current = null;
    if (!dirty.current || target === null) {
      markDirty(false);
      setTarget(wanted);
      return;
    }
    // Back, or a link to another item, with unsaved changes: put the URL back, then ask.
    push(target);
    mayLeave().then((ok) => {
      if (ok) window.history.back();
    });
  }, [wanted, target, items, tick, push, mayLeave, isSettled, kind]);

  // Closing the tab or reloading asks only while something is unsaved: a page with this listener
  // cannot be kept in the browser's back/forward cache.
  // biome-ignore lint/correctness/useExhaustiveDependencies: unmount only
  useEffect(() => () => window.removeEventListener("beforeunload", preventUnload), []);

  const close = useCallback<EntryEditor["close"]>(
    async ({ force = false, expect, settled } = {}) => {
      if (force) markDirty(false);
      else if (!(await mayLeave())) return;
      const current = readEditor(new URLSearchParams(window.location.search), kind);
      if (current === null) return;
      // Saved or deleted, but meanwhile another item was opened: leave that one alone.
      if (expect !== undefined && current !== expect) return;
      if (settled) settling.current = { settled, until: Date.now() + 5000 };
      window.history.back();
    },
    [kind, mayLeave, markDirty],
  );

  const setDirty = markDirty;

  return { target, open: push, switchTo, close, mayLeave, setDirty, reveal };
}
