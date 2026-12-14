import { cn } from "@/lib/cn";

/**
 * The LeetLog "L" mark in its box, drawn with the current theme's grays.
 * 16px in the app nav; the marketing headers pass `size-6`.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4 shrink-0", className)} aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--bg-inverse)" />
      <path d="M5 4.5v7h6" stroke="var(--fg-inverse)" strokeWidth="1.75" fill="none" />
    </svg>
  );
}
