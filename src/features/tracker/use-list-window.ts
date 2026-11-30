"use client";

import { useEffect, useRef, useState } from "react";

/** Rows rendered at first, and added each time the end comes near. */
const PAGE = 40;
/** How near (px) the end of the rendered rows may come before the next page is added. */
const AHEAD_PX = 240;

/**
 * Renders a long list (the whole LeetCode catalog) a page at a time, so it opens at once: put
 * `sentinel` on an empty element after the last rendered row, inside the scrolling element given
 * as `root`. Scrolling or arrowing down toward it adds the next page. A new `resetKey` (another
 * query) starts from the first page again.
 */
export function useListWindow(total: number, resetKey: unknown) {
  const [count, setCount] = useState(PAGE);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setCount(PAGE);
  }
  const root = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const more = count < total;

  // Observed again after every page: still in reach (a tall list), the next one follows.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page re-observes the sentinel
  useEffect(() => {
    const end = sentinel.current;
    if (!more || !end) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setCount((shown) => shown + PAGE);
      },
      { root: root.current, rootMargin: `0px 0px ${AHEAD_PX}px 0px` },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [more, count]);

  return { count: Math.min(count, total), root, sentinel };
}
