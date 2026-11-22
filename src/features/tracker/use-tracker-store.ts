"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useToast } from "@/components/ui/toast";
import type { Attempt, Problem } from "@/lib/types";
import * as actions from "./actions";
import { clearPendingRows, createPendingRows } from "./pending-rows";
import { createTrackerStore } from "./tracker-store";

/** The Tracker's store (tracker-store.ts) for this page view. */
export function useTrackerStore(
  initial: { problems: Problem[]; attempts: Attempt[] },
  options: { userId: string; onLimitReached: () => void; readOnly: boolean },
) {
  const { notify } = useToast();
  const router = useRouter();

  // The client cache keeps other pages' data for a while (next.config staleTimes), so after
  // any saved edit it must be dropped. Not on every edit: the Tracker already shows its own
  // truth. When the user leaves, `refresh()` clears the cache and re-fetches the page they
  // land on, so the Dashboard they open next counts what they just logged.
  const dirty = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (dirty.current) router.refresh();
    };
  }, [router]);

  const latest = useRef({ notify, router, onLimitReached: options.onLimitReached });
  latest.current = { notify, router, onLimitReached: options.onLimitReached };

  const [store] = useState(() =>
    createTrackerStore({
      initial,
      api: actions,
      pending: createPendingRows(() => window.sessionStorage, options.userId, {
        onWriteFailed: () =>
          latest.current.notify(
            "This tab could not keep a copy of an attempt that is not saved yet.",
            "neutral",
          ),
      }),
      readOnly: options.readOnly,
      notify: (message) => latest.current.notify(message, "danger"),
      onLimitReached: () => {
        if (mounted.current) latest.current.onLimitReached();
        else latest.current.notify("Not saved: open the Tracker to see why.", "danger");
      },
      onSaved: () => {
        // A save that lands after the user already left clears the cache itself.
        if (mounted.current) dirty.current = true;
        else latest.current.router.refresh();
      },
    }),
  );
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);

  useEffect(() => {
    // Another user's copies in this tab: theirs to lose, not this user's to see.
    try {
      clearPendingRows(window.sessionStorage, options.userId);
    } catch {}
    store.restore();
  }, [store, options.userId]);

  return { ...store, ...state };
}

export type TrackerStore = ReturnType<typeof useTrackerStore>;
