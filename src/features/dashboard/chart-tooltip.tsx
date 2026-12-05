"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TOOLTIP_SURFACE } from "@/components/ui/tooltip";

type State = { x: number; y: number; content: React.ReactNode } | null;

const OFFSET = 12;
const MARGIN = 8;
/** The chart whose tooltip shows: one at a time on the page, so a new one closes the last. */
let shown: (() => void) | null = null;

/**
 * Hover tooltip rendered in a portal with fixed positioning, so scroll
 * containers can't clip it. It sits above the pointer (or above the hovered
 * element, with `anchor: "target"`) and is clamped to the viewport on all sides.
 */
export function useChartTooltip() {
  const [state, setState] = useState<State>(null);
  const hide = useCallback(() => setState(null), []);
  const open = useCallback(
    (next: NonNullable<State>) => {
      if (shown !== hide) shown?.();
      shown = hide;
      setState(next);
    },
    [hide],
  );

  const show = useCallback(
    (
      event: React.MouseEvent | React.FocusEvent,
      content: React.ReactNode,
      anchor: "pointer" | "target" = "pointer",
    ) => {
      let x: number;
      let y: number;
      if (anchor === "pointer" && "clientX" in event && event.clientX) {
        x = event.clientX;
        y = event.clientY;
      } else {
        const box = (event.target as Element).getBoundingClientRect();
        x = box.left + box.width / 2;
        y = box.top;
      }
      open({ x, y, content });
    },
    [open],
  );
  /** Above a point in the viewport, for values reached by keyboard rather than the pointer. */
  const showAt = useCallback(
    (x: number, y: number, content: React.ReactNode) => open({ x, y, content }),
    [open],
  );

  const node = state ? <Tooltip {...state} /> : null;
  return { show, showAt, hide, node };
}

function Tooltip({ x, y, content }: { x: number; y: number; content: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const { width, height } = element.getBoundingClientRect();
    let left = x - width / 2;
    let top = y - height - OFFSET;
    if (top < MARGIN) top = y + OFFSET; // flip below the pointer
    left = Math.min(Math.max(left, MARGIN), window.innerWidth - width - MARGIN);
    top = Math.min(top, window.innerHeight - height - MARGIN);
    setPosition({ left, top });
  }, [x, y]);

  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      className={`pointer-events-none fixed z-50 max-w-popover shadow-popover ${TOOLTIP_SURFACE}`}
      style={{
        left: position?.left ?? x,
        top: position?.top ?? y,
        visibility: position ? "visible" : "hidden",
      }}
    >
      {content}
    </div>,
    document.body,
  );
}
