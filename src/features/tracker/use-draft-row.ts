"use client";

import { useEffect, useRef } from "react";
import type { Draft } from "./tracker-state";

/** Pickers, editors, menus and the sheet: they belong to whatever opened them. */
const OVERLAY = '[data-radix-popper-content-wrapper], [role="dialog"], [role="alertdialog"]';
const CONTROL =
  'a[href], button, input, textarea, select, summary, [role="menuitem"], [role="option"]';

/**
 * Keyboard and "moved on" handling for the row being logged (docs/specs/tracker-flow-grill.md):
 * Ctrl/Cmd+Enter is Done; Esc, unless something inside the row used it first, and using another
 * control leave the row. Switching tabs, scrolling and clicking empty space do not.
 */
export function useDraftRow(
  draft: Draft | null,
  actions: { onDone: () => void; onEscape: () => void; onLeave: () => void },
) {
  const latest = useRef(actions);
  latest.current = actions;
  const problemId = draft?.problem.id;

  useEffect(() => {
    if (!problemId) return;
    // By the path the event took: what was clicked may be gone by now.
    const within = (event: Event, selector: string) =>
      event.composedPath().some((node) => node instanceof Element && node.matches(selector));
    // The whole Problem counts as its row: its topic or difficulty may need filling in as well.
    const own = `[data-problem="${problemId}"]`;
    const movedOn = (event: Event) =>
      within(event, CONTROL) && !within(event, `${own}, ${OVERLAY}`);

    // With a pointer, leaving waits for the click to be delivered: the row may go, and what is
    // being clicked must not move away under the pointer.
    let pointer = false;
    const onPointerDown = () => {
      pointer = true;
    };
    const onClick = (event: MouseEvent) => {
      if (movedOn(event)) latest.current.onLeave();
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!pointer && movedOn(event)) latest.current.onLeave();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      pointer = false;
      if (event.defaultPrevented || within(event, OVERLAY)) return;
      if (event.key === "Escape") latest.current.onEscape();
      else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        latest.current.onDone();
      }
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("click", onClick);
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("click", onClick);
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [problemId]);
}
