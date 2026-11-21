"use client";

import { useEffect, useRef } from "react";
import { LAMP_GRID, lampGridCells } from "./lamp-grid";
import { type Lamp, type LampInput, lampTarget } from "./lamp-motion";

const FILL = ["", "var(--heat-1)", "var(--heat-2)", "var(--heat-3)", "var(--heat-4)"];
const CELLS = lampGridCells();
const STEP = LAMP_GRID.cell + LAMP_GRID.gap;
const WIDTH = LAMP_GRID.cols * STEP;
const HEIGHT = LAMP_GRID.rows * STEP;

/** How quickly the lamp catches up with its target (per second). */
const FOLLOW = 3;

function write(element: HTMLElement, lamp: Lamp) {
  element.style.setProperty("--lamp-x", `${(lamp.x * 100).toFixed(2)}%`);
  element.style.setProperty("--lamp-y", `${(lamp.y * 100).toFixed(2)}%`);
  element.style.setProperty("--lamp-i", lamp.intensity.toFixed(3));
}

/**
 * The hero background: a pre-filled heatmap lit by a soft white lamp behind
 * the "L", fading out toward the edges (see docs/design.md, Marketing
 * surface). The lamp follows `lampTarget`; every frame eases toward it and
 * writes CSS custom properties, so React never re-renders. The loop runs only
 * while the hero is on screen and the tab is visible.
 *
 * Fills its nearest positioned ancestor; place it inside the hero section.
 */
export function HeatmapLamp() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    let pointer: LampInput["pointer"] = null;
    let current: Lamp = lampTarget({ pointer: null, time: 0, scroll: 0, reducedMotion: true });
    let frame = 0;
    let last = 0;
    let onScreen = true;
    const start = performance.now();
    write(element, current);

    const input = (now: number): LampInput => {
      const rect = element.getBoundingClientRect();
      return {
        pointer,
        time: (now - start) / 1000,
        scroll: rect.height ? Math.max(0, Math.min(1, -rect.top / rect.height)) : 0,
        reducedMotion: reduced.matches,
      };
    };

    const tick = (now: number) => {
      const target = lampTarget(input(now));
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const k = 1 - Math.exp(-FOLLOW * dt);
      current = {
        x: current.x + (target.x - current.x) * k,
        y: current.y + (target.y - current.y) * k,
        intensity: current.intensity + (target.intensity - current.intensity) * k,
      };
      write(element, current);
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };
    const sync = () => {
      const run = onScreen && !document.hidden && !reduced.matches;
      if (run && !frame) frame = requestAnimationFrame(tick);
      if (!run) {
        stop();
        if (reduced.matches) {
          current = lampTarget(input(performance.now()));
          write(element, current);
        }
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !canHover.matches) return;
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      // Outside the hero there is no pointer to lean toward.
      pointer = x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
    };
    const onPointerLeave = () => {
      pointer = null;
    };

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(element);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    sync();

    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className="-z-10 pointer-events-none absolute inset-0">
      <svg
        aria-hidden="true"
        className="lamp-grid absolute inset-0 size-full"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id="lamp-cell" width={STEP} height={STEP} patternUnits="userSpaceOnUse">
            <rect width={LAMP_GRID.cell} height={LAMP_GRID.cell} rx={3} fill="var(--heat-0)" />
          </pattern>
        </defs>
        <rect width={WIDTH} height={HEIGHT} fill="url(#lamp-cell)" />
        {CELLS.map(({ col, row, level }) => (
          <rect
            key={`${col}-${row}`}
            x={col * STEP}
            y={row * STEP}
            width={LAMP_GRID.cell}
            height={LAMP_GRID.cell}
            rx={3}
            fill={FILL[level]}
          />
        ))}
      </svg>
      <div className="bg-lamp-light absolute inset-0" />
    </div>
  );
}
