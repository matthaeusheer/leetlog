"use client";

import { Button } from "@/components/ui/button";

/** Attempts with values that could not be saved; they stay in the list until they are. */
export function UnsavedBar({ count, onRetry }: { count: number; onRetry: () => void }) {
  return (
    <output className="contents">
      {count ? (
        <span
          // Saving these is not leaving the row being logged.
          data-keeps-draft
          className="flex items-center gap-3 border-gray-6 border-b bg-danger-subtle px-4 py-2 text-13 text-danger"
        >
          {count === 1 ? "1 attempt is not saved." : `${count} attempts are not saved.`}
          <Button size="sm" onClick={onRetry}>
            Try again
          </Button>
        </span>
      ) : null}
    </output>
  );
}
