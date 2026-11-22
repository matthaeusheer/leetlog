import Link from "next/link";
import { Wordmark } from "@/components/shell/wordmark";
import { Button } from "@/components/ui/button";
import { LandingContainer } from "./landing-container";

/** Logo on the left; Log In / Sign Up, or Log out / Dashboard when signed in, on the right. */
export function LandingNav({ signedIn, demo = false }: { signedIn: boolean; demo?: boolean }) {
  return (
    <header className="sticky top-0 z-10 border-gray-6 border-b bg-gray-1">
      <LandingContainer className="flex h-16 items-center justify-between gap-4">
        <nav aria-label="Main" className="flex items-center gap-6">
          <Link
            href="/home"
            className="flex items-center gap-2 font-semibold text-16 text-gray-12 tracking-tight"
          >
            <Wordmark className="size-6" />
            <span className="hidden sm:inline">LeetLog</span>
          </Link>
        </nav>
        <div className="flex items-center gap-2">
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
                <Button asChild variant="ghost">
                  <a href="/demo">Try the demo</a>
                </Button>
              ) : null}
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
