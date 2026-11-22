import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LandingContainer } from "@/features/landing/landing-container";
import { LandingShell } from "@/features/landing/landing-shell";

export const metadata: Metadata = { title: "Demo unavailable", robots: { index: false } };

/** Friendly page for when the demo user cannot be signed in (instead of a 500). */
export default function DemoUnavailablePage() {
  return (
    <LandingShell>
      <LandingContainer className="flex flex-col items-start gap-4 py-24">
        <h1 className="font-semibold text-24 text-gray-12 tracking-tight">Demo unavailable</h1>
        <p className="max-w-prose text-14 text-gray-11">
          The demo is taking a break right now. Please try again in a few minutes, or create a free
          account to start your own log.
        </p>
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/login?mode=signup">Create your free account</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/demo/exit">Back to home</Link>
          </Button>
        </div>
      </LandingContainer>
    </LandingShell>
  );
}
