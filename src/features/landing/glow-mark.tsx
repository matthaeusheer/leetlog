import { cn } from "@/lib/cn";
import { HeatmapLamp } from "./heatmap-lamp";
import { LampStatic } from "./lamp-static";

/**
 * The app icon's "L" without its box: a solid black shape lit from behind by
 * the HeatmapLamp (after vercel.com's triangle; see docs/design.md, Marketing
 * surface). Used by the hero and the login page; `className` sets the size,
 * and the light scales with it.
 */
export function GlowMark({ className }: { className?: string }) {
  return (
    <div data-lamp-root className={cn("lamp-root relative", className)}>
      {/* Without JavaScript the canvas never runs: the plain lit mark stands in. */}
      <noscript>
        <LampStatic />
      </noscript>
      {/* The L stays hidden until the lamp's first frame, then fades in with it. */}
      <noscript>
        <style>{".lamp-mark{opacity:1}"}</style>
      </noscript>
      <HeatmapLamp />
      <svg viewBox="6.5 5.75 20 20" className="lamp-mark relative size-full" aria-hidden="true">
        <path
          d="M11 8.5v14.5h11"
          stroke="var(--hero-mark)"
          strokeWidth="3.5"
          fill="none"
          strokeLinecap="square"
        />
      </svg>
    </div>
  );
}
