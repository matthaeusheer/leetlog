import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { isDemoEnabled } from "@/lib/demo/config";
import { sessionUserId } from "@/lib/supabase/server";
import { GlowMark } from "./glow-mark";
import { LandingContainer } from "./landing-container";

const PILL = "h-12 rounded-full px-6 text-16";
const PITCH = [
  "Explore patterns.",
  "Build templates.",
  "Connect it all.",
  "Become a LeetCode mastermind.",
];

/** "Open app" when signed in, otherwise sign-up and the demo (or the product shot). */
function HeroActions({
  signedIn,
  demo,
  className,
}: {
  signedIn: boolean;
  demo: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {signedIn ? (
        <Button asChild variant="primary" className={PILL}>
          <Link href="/">Open app</Link>
        </Button>
      ) : (
        <>
          <Button asChild variant="primary" className={PILL}>
            <Link href="/login?mode=signup">Start free</Link>
          </Button>
          {demo ? (
            <Button asChild variant="secondary" className={PILL}>
              {/* A plain link: /demo is a route handler that sets the demo cookie. */}
              <a href="/demo">Try the demo</a>
            </Button>
          ) : (
            <Button asChild variant="secondary" className={PILL}>
              <a href="#product-shot">See it in action</a>
            </Button>
          )}
        </>
      )}
    </div>
  );
}

/**
 * "LeetCode done right." on the left, the black "L" mark lit by the heatmap
 * lamp in the centre, the pitch as short stacked lines on the right (after
 * vercel.com/home). Signed-in visitors get "Open app" instead of sign-up and demo.
 *
 * Below `lg` it is one screen tall: the headline at the top, the mark in the
 * middle of the screen, the actions and the pitch below it. The headline and
 * the block below share the space left by the mark equally, so the mark sits
 * at the centre. The actions render once per layout; the other copy is
 * display:none.
 */
export async function Hero() {
  const demo = isDemoEnabled();
  const signedIn = (await sessionUserId()) !== null;
  return (
    <section
      id="hero"
      aria-label="Hero"
      className="relative isolate flex min-h-hero-screen flex-col overflow-hidden lg:min-h-hero lg:flex-row lg:items-center lg:py-section"
    >
      <LandingContainer className="flex flex-1 flex-col items-center gap-8 py-6 lg:grid lg:flex-none lg:grid-cols-3 lg:gap-12 lg:py-0">
        <div className="flex w-full flex-1 basis-0 flex-col gap-8 lg:flex-none lg:basis-auto">
          <h1 className="font-semibold text-48 text-gray-12 tracking-display xl:text-64">
            LeetCode done right.
          </h1>
          <HeroActions signedIn={signedIn} demo={demo} className="hidden lg:flex" />
        </div>
        <GlowMark className="mx-auto shrink-0 size-hero-mark-sm lg:size-hero-mark" />
        <div className="flex w-full flex-1 basis-0 flex-col gap-8 lg:flex-none lg:basis-auto">
          <HeroActions signedIn={signedIn} demo={demo} className="lg:hidden" />
          <p className="flex flex-col font-medium text-16 text-gray-12 tracking-tight lg:text-20">
            {PITCH.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
        </div>
      </LandingContainer>
    </section>
  );
}
