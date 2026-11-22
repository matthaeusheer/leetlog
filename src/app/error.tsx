"use client";

import { ErrorView } from "@/components/shell/error-view";

/** Errors outside the app shell: marketing pages, login, auth. */
export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <ErrorView error={error} retry={retry} source="app" homeHref="/" homeLabel="Back to LeetLog" />
  );
}
