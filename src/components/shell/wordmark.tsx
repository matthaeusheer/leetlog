/** The LeetLog "L" mark in its box, drawn with the current theme's grays. */
export function Wordmark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--gray-12)" />
      <path d="M5 4.5v7h6" stroke="var(--gray-1)" strokeWidth="1.75" fill="none" />
    </svg>
  );
}
