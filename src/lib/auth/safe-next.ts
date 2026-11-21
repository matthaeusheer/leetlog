/**
 * A post-sign-in destination, only if it stays on this site: a path starting
 * with a single `/`. Backslashes are rejected anywhere, because browsers read
 * `/\host` as `//host` (another site). Anything else falls back to `/`.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next?.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  return next;
}
