"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Wordmark } from "@/components/shell/wordmark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { captureError, type ErrorContext } from "@/lib/telemetry";

/**
 * Shared body of the route error boundaries: reports the error once, says what
 * happened without a stack trace, offers retry and a way out. The digest is
 * shown as a reference users can quote to support.
 */
export function ErrorView({
  error,
  retry,
  source,
  homeHref,
  homeLabel,
  className,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  source: ErrorContext["source"];
  homeHref: string;
  homeLabel: string;
  className?: string;
}) {
  useEffect(() => {
    void captureError(error, { source, digest: error.digest });
  }, [error, source]);

  return (
    <div
      className={cn("mx-auto flex max-w-dialog flex-col items-start gap-4 px-4 py-24", className)}
    >
      <Wordmark className="size-6" />
      <h1 className="font-semibold text-20 text-gray-12 tracking-tight">Something went wrong</h1>
      <p className="text-14 text-gray-11">
        This page hit an unexpected error. Your data is safe. Try again, and if it keeps happening,
        tell us what you were doing.
      </p>
      <div className="flex items-center gap-2 pt-1">
        <Button variant="primary" onClick={() => retry()}>
          Try again
        </Button>
        <Button asChild variant="ghost">
          <Link href={homeHref}>{homeLabel}</Link>
        </Button>
      </div>
      {error.digest ? (
        <p className="font-mono text-12 text-gray-9">Reference: {error.digest}</p>
      ) : null}
    </div>
  );
}
