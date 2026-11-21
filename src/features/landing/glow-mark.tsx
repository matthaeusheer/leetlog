import { cn } from "@/lib/cn";

/**
 * The app icon's "L" without its box, filled with the background color so it
 * reads only through its hairline rim and the glow behind it (the marketing
 * surface's one allowed glow, see docs/design.md). Used by the hero and the
 * login page; `className` sets the size.
 */
export function GlowMark({ className }: { className?: string }) {
  return (
    <div className={cn("relative animate-fade-in", className)}>
      <div aria-hidden="true" className="-inset-16 absolute bg-hero-glow" />
      <svg viewBox="6.5 5.75 20 20" className="relative size-full" aria-hidden="true">
        {/* Rim: the same L, a hair thicker, under the background-colored one. */}
        <path
          d="M11 8.5v14.5h11"
          stroke="var(--gray-8)"
          strokeWidth="3.75"
          fill="none"
          strokeLinecap="square"
        />
        <path
          d="M11 8.5v14.5h11"
          stroke="var(--gray-1)"
          strokeWidth="3.5"
          fill="none"
          strokeLinecap="square"
        />
      </svg>
    </div>
  );
}
