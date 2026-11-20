"use client";

import { useCallback, useRef, useState } from "react";

export type TooltipState = { x: number; y: number; content: React.ReactNode } | null;

/** Hover tooltip positioned relative to a container; flips left near the right edge. */
export function useChartTooltip() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState>(null);
  const show = useCallback(
    (event: React.MouseEvent | React.FocusEvent, content: React.ReactNode) => {
      const box = containerRef.current?.getBoundingClientRect();
      if (!box) return;
      const target = (event.target as Element).getBoundingClientRect();
      const x =
        "clientX" in event && event.clientX ? event.clientX : target.left + target.width / 2;
      const y = "clientY" in event && event.clientY ? event.clientY : target.top;
      setTooltip({ x: x - box.left, y: y - box.top, content });
    },
    [],
  );
  const hide = useCallback(() => setTooltip(null), []);
  const width = containerRef.current?.clientWidth ?? 0;
  const node = tooltip ? (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-20 max-w-popover animate-fade-in rounded-control bg-gray-12 px-2 py-1 text-12 text-gray-1 shadow-popover"
      style={{
        left: tooltip.x,
        top: tooltip.y,
        transform: `translate(${tooltip.x > width - 200 ? "calc(-100% - 8px)" : "8px"}, calc(-100% - 8px))`,
      }}
    >
      {tooltip.content}
    </div>
  ) : null;
  return { containerRef, show, hide, node };
}
