import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LandingContainer } from "./landing-container";

const PILL = "h-12 rounded-full px-6 text-16";

/**
 * "LeetCode done right." on the left, the glowing "L" mark in the centre, the
 * one-line pitch on the right (after vercel.com/home). Stacks to one column
 * below `lg`.
 */
export function Hero() {
  return (
    <section id="hero" aria-label="Hero" className="flex items-center py-section lg:min-h-hero">
      <LandingContainer className="grid grid-cols-1 items-center gap-12 lg:grid-cols-3">
        <div className="flex flex-col gap-8">
          <h1 className="font-semibold text-48 text-gray-12 tracking-display xl:text-64">
            LeetCode done right.
          </h1>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="primary" className={PILL}>
              <Link href="/login?mode=signup">Start free</Link>
            </Button>
            <Button asChild variant="secondary" className={PILL}>
              <a href="#demo">See it in action</a>
            </Button>
          </div>
        </div>
        <HeroMark />
        <p className="text-16 text-gray-12 tracking-tight lg:text-20">
          Connect LeetCode problems with templates and patterns.
        </p>
      </LandingContainer>
    </section>
  );
}

/**
 * The app icon's "L" without its box, filled with the background color so it
 * reads only through its hairline rim and the glow behind it (the marketing
 * surface's one allowed glow, see docs/design.md).
 */
function HeroMark() {
  return (
    <div className="relative mx-auto size-hero-mark-sm animate-fade-in lg:size-hero-mark">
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
