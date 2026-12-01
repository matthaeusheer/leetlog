import Link from "next/link";
import { Wordmark } from "@/components/shell/wordmark";
import { Button } from "@/components/ui/button";
import { LandingContainer } from "./landing-container";

/**
 * Logo and "LeetLog" on the left; Try the demo / Log in / Sign up, or Log out /
 * Dashboard when signed in, on the right. On phones the demo link reads "Try Demo" so all fits.
 */
export function LandingNav({ signedIn, demo = false }: { signedIn: boolean; demo?: boolean }) {
  return (
    <header className="sticky top-safe z-10 border-gray-6 border-b bg-gray-1">
      <LandingContainer className="flex h-16 items-center justify-between gap-4">
        <nav aria-label="Main" className="flex items-center gap-6">
          <Link
            href="/home"
            className="flex items-center gap-2 font-semibold text-16 text-gray-12 tracking-tight"
          >
            <Wordmark className="size-6" />
            <span>LeetLog</span>
          </Link>
        </nav>
        <div className="me-ribbon flex items-center gap-1 sm:gap-2">
          {signedIn ? (
            <>
              <form action="/auth/signout" method="post">
                <Button type="submit" variant="ghost">
                  Log out
                </Button>
              </form>
              <Button asChild variant="primary">
                <Link href="/">Dashboard</Link>
              </Button>
            </>
          ) : (
            <>
              {demo ? (
                <Button asChild variant="ghost" className="max-sm:px-2">
                  {/* A plain link: /demo is a route handler that sets the demo cookie. */}
                  <a href="/demo">
                    <span className="sm:hidden">Try Demo</span>
                    <span className="hidden sm:inline">Try the demo</span>
                  </a>
                </Button>
              ) : null}
              <Button asChild variant="ghost" className="max-sm:px-2">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild variant="primary">
                <Link href="/login?mode=signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>
      </LandingContainer>
    </header>
  );
}
