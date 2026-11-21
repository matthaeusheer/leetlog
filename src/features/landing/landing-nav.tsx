import Link from "next/link";
import { Wordmark } from "@/components/shell/wordmark";
import { Button } from "@/components/ui/button";
import { LandingContainer } from "./landing-container";

/** Logo and "Pricing" on the left; Log In / Sign Up, or Dashboard when signed in, on the right. */
export function LandingNav({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-10 border-gray-6 border-b bg-gray-1">
      <LandingContainer className="flex h-16 items-center justify-between gap-4">
        <nav aria-label="Main" className="flex items-center gap-6">
          <Link
            href="/home"
            className="flex items-center gap-2 font-semibold text-14 text-gray-12 tracking-tight"
          >
            <Wordmark />
            <span className="hidden sm:inline">LeetLog</span>
          </Link>
          {/* Absolute so it also works from /privacy and /terms; on /home it only scrolls. */}
          <Link
            href="/home#pricing"
            className="text-14 text-gray-11 transition-colors duration-150 ease-out hover:text-gray-12"
          >
            Pricing
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          {signedIn ? (
            <Button asChild variant="primary">
              <Link href="/">Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login">Log In</Link>
              </Button>
              <Button asChild variant="primary">
                <Link href="/login?mode=signup">Sign Up</Link>
              </Button>
            </>
          )}
        </div>
      </LandingContainer>
    </header>
  );
}
