"use client";

import { useLayoutEffect, useState } from "react";

/** Subpixel slack: at the page's end the sentinel can sit a fraction of a pixel below it. */
const SLACK_PX = 1;

/**
 * Whether a `sticky bottom-0` bar is stuck, i.e. content scrolls under it. Put the returned ref
 * on a zero-height element right after the bar: it sits at the bar's natural place, so it is
 * below the viewport exactly while the bar is stuck. Measured before the first paint.
 */
export function useStuckToBottom() {
  const [sentinel, setSentinel] = useState<HTMLElement | null>(null);
  const [stuck, setStuck] = useState(false);
  useLayoutEffect(() => {
    if (!sentinel) return;
    const below = (top: number) => top > window.innerHeight + SLACK_PX;
    setStuck(below(sentinel.getBoundingClientRect().top));
    const observer = new IntersectionObserver(
      ([entry]) => entry && setStuck(below(entry.boundingClientRect.top)),
      { rootMargin: `0px 0px ${SLACK_PX}px 0px` },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinel]);
  return { sentinel: setSentinel, stuck };
}
