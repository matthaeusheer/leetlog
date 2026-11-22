import Link from "next/link";
import { Button } from "@/components/ui/button";
import { isDemoEnabled } from "@/lib/demo/config";
import { createClient } from "@/lib/supabase/server";
import { GlowMark } from "./glow-mark";
import { LandingContainer } from "./landing-container";

const PILL = "h-12 rounded-full px-6 text-16";
const PITCH = [
  "Explore patterns.",
  "Build templates.",
  "Connect it all.",
  "Become a LeetCode mastermind.",
];

/**
 * "LeetCode done right." on the left, the black "L" mark lit by the heatmap
 * lamp in the centre, the pitch as short stacked lines on the right (after
 * vercel.com/home). Signed-in visitors get "Open app" instead of sign-up and demo. Stacks to one column below `lg`.
 */
export async function Hero() {
  const demo = isDemoEnabled();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return (
    <section
      id="hero"
      aria-label="Hero"
      className="relative isolate flex items-center overflow-hidden py-section lg:min-h-hero"
    >
      <LandingContainer className="grid grid-cols-1 items-center gap-12 lg:grid-cols-3">
        <div className="flex flex-col gap-8">
          <h1 className="font-semibold text-48 text-gray-12 tracking-display xl:text-64">
            LeetCode done right.
          </h1>
          <div className="flex flex-wrap gap-3">
            {user ? (
              <>
                <Button asChild variant="primary" className={PILL}>
                  <Link href="/">Open app</Link>
                </Button>
                <Button asChild variant="secondary" className={PILL}>
                  <a href="#product-shot">See it in action</a>
                </Button>
              </>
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
        </div>
        <GlowMark className="mx-auto size-hero-mark-sm lg:size-hero-mark" />
        <p className="flex flex-col font-medium text-16 text-gray-12 tracking-tight lg:text-20">
          {PITCH.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
      </LandingContainer>
    </section>
  );
}
