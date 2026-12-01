"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useToast } from "@/components/ui/toast";
import { addLinks } from "@/features/links/actions";
import type { LinkedEntity } from "@/features/links/queries";
import type { ProblemLinks } from "./problem-links";
import { type QueuedLinks, queuedLinksDue } from "./queued-links";
import { ownerOfProblem, type TrackerState } from "./tracker-state";

/** What the phone Log sheet needs to show and change a Problem's Template and Pattern links. */
export type SheetLinks = {
  /** The Tracker's links of a saved Problem (its Links column). */
  stored: ProblemLinks;
  /** A saved Problem's links changed: the Links column follows. */
  onChange: (problemId: string, links: LinkedEntity[]) => void;
  /** Whether the Problem is stored, so links to it can be saved at once. */
  isSaved: (problemId: string) => boolean;
  /** Links picked for a Problem that is not saved yet (they wait for its insert). */
  queued: (problemId: string) => LinkedEntity[];
  /** Replaces those: sent once the Problem is saved, forgotten when it is discarded. */
  queue: (problemId: string, links: LinkedEntity[]) => void;
};

/**
 * The Log sheet's links, with a queue for a new Problem's: a link needs both ends stored, so they
 * are sent once the Problem's insert is through (also after a retry). A link that fails is
 * reported; the attempt is saved by then and stays.
 */
export function useSheetLinks(
  store: { getState: () => TrackerState; subscribe: (listener: () => void) => () => void },
  stored: ProblemLinks,
  onChange: (problemId: string, links: LinkedEntity[]) => void,
): SheetLinks {
  const { getState, subscribe } = store;
  const { notify } = useToast();
  const queue = useRef<QueuedLinks>(new Map());
  const report = useRef({ notify, onChange });
  report.current = { notify, onChange };

  const flush = useCallback(() => {
    const { send, drop } = queuedLinksDue(queue.current, getState());
    for (const problemId of drop) queue.current.delete(problemId);
    for (const problemId of send) {
      const links = queue.current.get(problemId) ?? [];
      queue.current.delete(problemId);
      const refs = links.map(({ kind, id }) => ({ kind, id }));
      addLinks({ kind: "problem", id: problemId }, refs)
        .catch(() => ({ ok: false as const, error: "the server could not be reached" }))
        .then((result) => {
          if (result.ok) report.current.onChange(problemId, links);
          else report.current.notify(`Links not saved: ${result.error}`, "danger");
        });
    }
  }, [getState]);

  useEffect(() => subscribe(flush), [subscribe, flush]);

  return useMemo(
    () => ({
      stored,
      onChange,
      isSaved: (problemId) => !ownerOfProblem(getState(), problemId),
      queued: (problemId) => queue.current.get(problemId) ?? [],
      queue: (problemId, links) => {
        if (links.length) queue.current.set(problemId, links);
        else queue.current.delete(problemId);
        flush();
      },
    }),
    [getState, stored, onChange, flush],
  );
}
