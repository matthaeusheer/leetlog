"use client";

import { useEffect, useRef } from "react";
import { createDraftRowGuard } from "./draft-row-guard";
import type { DraftStart } from "./tracker-state";

type Handlers = {
  onDone: (attemptId: string) => void;
  onEscape: (attemptId: string) => void;
  onLeave: (attemptId: string) => void;
};

/** Attaches the guard of the row being logged (draft-row-guard.ts) to the window. */
export function useDraftRow(draft: DraftStart | null, handlers: Handlers) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const attemptId = draft?.attempt.id;
  const problemId = draft?.problem.id;

  useEffect(() => {
    if (!attemptId || !problemId) return;
    const guard = createDraftRowGuard({
      attemptId,
      problemId,
      onDone: (id) => latest.current.onDone(id),
      onEscape: (id) => latest.current.onEscape(id),
      onLeave: (id) => latest.current.onLeave(id),
      defer: (task) => {
        const timer = window.setTimeout(task, 0);
        return () => window.clearTimeout(timer);
      },
    });
    const listeners = [
      ["pointerdown", guard.pointerdown, true],
      ["pointerup", guard.pointerup, true],
      ["pointercancel", guard.pointercancel, true],
      ["click", guard.click, false],
      ["focusin", guard.focusin, false],
      ["keydown", guard.keydown, false],
    ] as const;
    for (const [type, listener, capture] of listeners)
      window.addEventListener(type, listener as EventListener, capture);
    return () => {
      guard.dispose();
      for (const [type, listener, capture] of listeners)
        window.removeEventListener(type, listener as EventListener, capture);
    };
  }, [attemptId, problemId]);
}
