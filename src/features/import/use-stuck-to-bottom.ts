"use client";

import { useLayoutEffect, useState } from "react";

/** Subpixel slack: at the page's end the sentinel can sit a fraction of a pixel below it. */
const SLACK_PX = 1;

/**
 * Whether a `sticky bottom-0` bar is stuck, i.e. content scrolls under it. Put `sentinelRef` on
 * a zero-height element right after the bar: it sits at the bar's natural place, so it is below
 * the viewport exactly while the bar is stuck. Measured before the first paint. The page itself
 * must scroll (no `overflow` container around the bar).
 */
export function useStuckToBottom() {
  const [sentinel, sentinelRef] = useState<HTMLElement | null>(null);
  const [stuck, setStuck] = useState(false);
  useLayoutEffect(() => {
    if (!sentinel) return;
    const viewport = document.documentElement.clientHeight;
    setStuck(sentinel.getBoundingClientRect().top > viewport + SLACK_PX);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const bottom = entry.rootBounds?.bottom ?? document.documentElement.clientHeight;
        setStuck(!entry.isIntersecting && entry.boundingClientRect.top >= bottom);
      },
      { rootMargin: `0px 0px ${SLACK_PX}px 0px` },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinel]);
  return { sentinelRef, stuck };
}
