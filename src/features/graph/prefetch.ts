"use client";

import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";

/** Idle delay before the Tracker is warmed, so the graph's own first frames never compete. */
const WARM_DELAY_MS = 1500;

/**
 * Opening a node is a `router.push`, so nothing is prefetched for it the way a `<Link>` would
 * be. Once the graph is idle, the Tracker's shell (route and skeleton) is fetched, so a tap on a
 * problem shows the skeleton at once instead of after a round trip; on a phone no sidebar link
 * has done that already. Returns the prefetch for a node the mouse rests on: its page in full,
 * so the sheet opens without waiting for the server.
 *
 * Not on touch: a finger lifts a few milliseconds after it lands, and a full prefetch still in
 * flight holds the navigation back, skeleton included (measured in #232).
 */
export function useGraphPrefetch() {
  const router = useRouter();
  useEffect(() => {
    let live = true;
    // Again whenever the cached copy goes stale, for a graph left open.
    const warm = () => {
      if (live) router.prefetch("/tracker", { kind: PrefetchKind.AUTO, onInvalidate: warm });
    };
    const timer = window.setTimeout(() => {
      if ("requestIdleCallback" in window) window.requestIdleCallback(warm, { timeout: 2000 });
      else warm();
    }, WARM_DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [router]);
  return useCallback(
    (href: string) => router.prefetch(href, { kind: PrefetchKind.FULL }),
    [router],
  );
}
