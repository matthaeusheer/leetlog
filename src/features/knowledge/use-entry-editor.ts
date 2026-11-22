"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useConfirm } from "@/components/ui/confirm";
import { type EditorKind, readEditor, withEditor } from "./editor-url";

export type EntryEditor = {
  /** What is open: an id, `NEW_ENTRY` or null. */
  target: string | null;
  open: (target: string) => void;
  /** Closes; with unsaved changes it asks first, unless `force` (saved or deleted). */
  close: (options?: { force?: boolean }) => Promise<void>;
  /** True when nothing is unsaved or the user agreed to lose it. */
  mayLeave: () => Promise<boolean>;
  /** The open form reports whether it holds unsaved changes. */
  setDirty: (dirty: boolean) => void;
  /** An item just stored: shown once the refreshed list has it. */
  reveal: RefObject<string | null>;
};

/**
 * Which item is open in the Editor lives in the URL, changed with the History API only: the
 * Overview already has the data, so opening and closing need no request, and Back closes.
 */
export function useEntryEditor(kind: EditorKind): EntryEditor {
  const search = useSearchParams();
  const pathname = usePathname();
  const confirm = useConfirm();
  const wanted = readEditor(new URLSearchParams(search), kind);
  // What is shown trails the URL: with unsaved changes it stays until the user decides.
  const [target, setTarget] = useState(wanted);
  const dirty = useRef(false);
  const asking = useRef(false);
  const reveal = useRef<string | null>(null);
  /** The target of the history entry we added, so closing it can step back instead of piling up. */
  const pushed = useRef<string | null>(null);

  const push = useCallback(
    (next: string) => {
      pushed.current = next;
      reveal.current = null;
      const query = withEditor(window.location.search, kind, next);
      window.history.pushState(null, "", `${pathname}${query}`);
    },
    [kind, pathname],
  );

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
    if (ok) dirty.current = false;
    return ok;
  }, [confirm]);

  useEffect(() => {
    if (wanted === target) return;
    if (!dirty.current || target === null) {
      dirty.current = false;
      setTarget(wanted);
      return;
    }
    // Back, or a link to another item, with unsaved changes: put the URL back, then ask.
    push(target);
    mayLeave().then((ok) => {
      if (ok) window.history.back();
    });
  }, [wanted, target, push, mayLeave]);

  // Closing the tab or reloading.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const close = useCallback(
    async ({ force = false }: { force?: boolean } = {}) => {
      if (force) dirty.current = false;
      else if (!(await mayLeave())) return;
      const current = readEditor(new URLSearchParams(window.location.search), kind);
      if (current === null) return;
      // After a write, replace the entry instead: stepping back shows the page as it was before
      // and only then the refreshed one, while this waits for the refresh.
      if (!force && pushed.current === current) {
        pushed.current = null;
        window.history.back();
        return;
      }
      const query = withEditor(window.location.search, kind, null);
      window.history.replaceState(null, "", `${pathname}${query}`);
    },
    [kind, mayLeave, pathname],
  );

  const setDirty = useCallback((value: boolean) => {
    dirty.current = value;
  }, []);

  return { target, open: push, close, mayLeave, setDirty, reveal };
}
