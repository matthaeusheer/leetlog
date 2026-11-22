"use client";

import { ErrorView } from "@/components/shell/error-view";

/** Errors inside the app shell: the nav stays, only the page area is replaced. */
export default function AppShellError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <ErrorView
      error={error}
      retry={retry}
      source="app-shell"
      homeHref="/"
      homeLabel="Back to dashboard"
    />
  );
}
