import { cn } from "@/lib/cn";

/**
 * The app icon's "L" without its box: a solid black shape lit from behind
 * (after vercel.com's triangle). On the login page the light is the static
 * `bg-hero-glow`; in the hero, `glow={false}` because the HeatmapLamp behind
 * it is the light (see docs/design.md, Marketing surface). `className` sets
 * the size.
 */
export function GlowMark({ className, glow = true }: { className?: string; glow?: boolean }) {
  return (
    <div className={cn("relative animate-fade-in", className)}>
      {glow ? <div aria-hidden="true" className="-inset-16 absolute bg-hero-glow" /> : null}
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
