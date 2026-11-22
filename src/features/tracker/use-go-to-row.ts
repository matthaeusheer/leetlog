"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { ProblemGroup } from "./grouping";
import { attemptCell } from "./tracker-table";
import { attemptTop, HEADER_HEIGHT, ROW_HEIGHT } from "./windowing";

/** Frames to wait for a row to be rendered after scrolling to it or clearing the filters. */
const MAX_FRAMES = 60;

/** A row to go to: to log into it (its time field opens), or just to show it (its date gets the focus). */
type Target = { attemptId: string; log: boolean };

/**
 * Scrolls to an attempt's row and focuses it. The table renders only the rows near the viewport,
 * so a row is scrolled to by its computed offset and is in the DOM a frame or two later.
 */
export function useGoToRow({
  groups,
  scrollRef,
  hold,
  onHidden,
}: {
  groups: ProblemGroup[];
  scrollRef: RefObject<HTMLDivElement | null>;
  /** Wait while something else holds the focus (the sheet). */
  hold: boolean;
  /** The row to log into is not listed: a search or filter hides it. */
  onHidden: () => void;
}) {
  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  const scrollTo = useCallback(
    (attemptId: string): boolean => {
      const scroller = scrollRef.current;
      const top = attemptTop(groupsRef.current, attemptId);
      if (!scroller || top === null) return false;
      const hiddenAbove = top < scroller.scrollTop + HEADER_HEIGHT;
      const hiddenBelow = top + ROW_HEIGHT > scroller.scrollTop + scroller.clientHeight;
      if (hiddenAbove || hiddenBelow)
        scroller.scrollTop = Math.max(0, top - Math.round(scroller.clientHeight / 2));
      return true;
    },
    [scrollRef],
  );

  const [target, goTo] = useState<Target | null>(null);
  useEffect(() => {
    if (!target || hold) return;
    let frame = 0;
    let frames = 0;
    const go = () => {
      frames++;
      const listed = scrollTo(target.attemptId);
      const cell = attemptCell(target.attemptId, target.log ? "time" : "date");
      if (listed && cell) {
        if (target.log) cell.click();
        else cell.focus();
        goTo(null);
      } else if (frames < MAX_FRAMES) {
        if (!listed && target.log && frames === 1) onHidden();
        frame = requestAnimationFrame(go);
      } else goTo(null);
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [target, hold, scrollTo, onHidden]);

  return { goTo, scrollTo };
}
