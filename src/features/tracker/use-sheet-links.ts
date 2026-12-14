"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useToast } from "@/components/ui/toast";
import { addLinks, removeLink } from "@/features/links/actions";
import type { LinkedEntity } from "@/features/links/queries";
import type { ProblemLinks } from "./problem-links";
import { type QueuedLinks, queuedLinksDue } from "./queued-links";
import { ownerOfProblem, type TrackerState } from "./tracker-state";

const toRef = ({ kind, id }: LinkedEntity) => ({ kind, id });

/** What the phone Log sheet needs to show and change a Problem's Template and Pattern links. */
export type SheetLinks = {
  /** The Tracker's links of a saved Problem (its Links column). */
  byProblem: ProblemLinks;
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
  byProblem: ProblemLinks,
  onChange: (problemId: string, links: LinkedEntity[]) => void,
): SheetLinks {
  const { getState, subscribe } = store;
  const { notify } = useToast();
  const queue = useRef<QueuedLinks>(new Map());
  const report = useRef({ notify, onChange });
  report.current = { notify, onChange };

  // What the queue has sent per Problem: a form opened before the insert landed may still drop one.
  const sent = useRef(new Map<string, LinkedEntity[]>());

  const flush = useCallback(() => {
    const { send, drop } = queuedLinksDue(queue.current, getState());
    for (const problemId of drop) queue.current.delete(problemId);
    for (const problemId of send) {
      const links = queue.current.get(problemId) ?? [];
      queue.current.delete(problemId);
      const before = sent.current.get(problemId) ?? [];
      sent.current.set(problemId, [...before, ...links]);
      addLinks({ kind: "problem", id: problemId }, links.map(toRef))
        .catch(() => ({ ok: false as const, error: "the server could not be reached" }))
        .then((result) => {
          if (result.ok)
            return report.current.onChange(problemId, sent.current.get(problemId) ?? []);
          // Named, so they can be linked again from the Links column.
          const titles = links.map((link) => link.title).join(", ");
          report.current.notify(`Not linked: ${titles}: ${result.error}`, "danger");
        });
    }
  }, [getState]);

  useEffect(() => subscribe(flush), [subscribe, flush]);

  return useMemo(
    () => ({
      byProblem,
      onChange,
      isSaved: (problemId) => !ownerOfProblem(getState(), problemId),
      queued: (problemId) => queue.current.get(problemId) ?? [],
      queue: (problemId, links) => {
        // Sent already while the form was open: send only what is new, unlink what was dropped.
        const already = sent.current.get(problemId) ?? [];
        const has = (list: LinkedEntity[], link: LinkedEntity) =>
          list.some((item) => item.kind === link.kind && item.id === link.id);
        const dropped = already.filter((link) => !has(links, link));
        const fresh = links.filter((link) => !has(already, link));
        if (dropped.length) {
          sent.current.set(
            problemId,
            already.filter((link) => !dropped.includes(link)),
          );
          for (const link of dropped)
            void removeLink({ kind: "problem", id: problemId }, toRef(link)).catch(() => {});
          onChange(problemId, sent.current.get(problemId) ?? []);
        }
        if (fresh.length) queue.current.set(problemId, fresh);
        else queue.current.delete(problemId);
        flush();
      },
    }),
    [getState, byProblem, onChange, flush],
  );
}
