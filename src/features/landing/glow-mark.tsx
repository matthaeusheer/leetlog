import type * as React from "react";
import { cn } from "@/lib/cn";

/**
 * The app icon's "L" without its box: a solid black shape lit from behind
 * (after vercel.com's triangle). `backdrop` is the light behind it: by
 * default the static `bg-hero-glow` (the login page); the hero passes its
 * HeatmapLamp (see docs/design.md, Marketing surface). `className` sets the
 * size.
 */
export function GlowMark({
  className,
  backdrop = <div aria-hidden="true" className="-inset-16 absolute bg-hero-glow" />,
}: {
  className?: string;
  backdrop?: React.ReactNode;
}) {
  return (
    <div className={cn("relative animate-fade-in", className)}>
      {backdrop}
      <svg viewBox="6.5 5.75 20 20" className="relative size-full" aria-hidden="true">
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
