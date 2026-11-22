/** Name of the plain flag cookie set by `/demo`. Not a secret and not a credential. */
export const DEMO_COOKIE = "ll_demo";

/** Demo mode ships dark: only an explicit `DEMO_ENABLED=true` (or `1`) turns it on. */
export function isDemoEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const value = env.DEMO_ENABLED?.trim().toLowerCase();
  return value === "true" || value === "1";
}

export type ViewerKind = "user" | "demo";

/**
 * Who the server reads as. A real session always wins over the demo cookie
 * (a signed-in user with a stale `ll_demo` sees their own data); the cookie
 * only counts while the flag is on.
 */
export function pickViewerKind({
  hasSession,
  demoCookie,
  demoEnabled,
}: {
  hasSession: boolean;
  demoCookie: boolean;
  demoEnabled: boolean;
}): ViewerKind | null {
  if (hasSession) return "user";
  if (demoCookie && demoEnabled) return "demo";
  return null;
}

/** Shown when a write reaches the server as the demo viewer. */
export const DEMO_READONLY_MESSAGE = "Demo is read-only. Sign up to keep your own log";

/** Tooltip text for controls that are disabled in the demo. */
export const DEMO_DISABLED_HINT = "Read-only demo";

/** Height of the demo banner; the app shell exposes it as `--demo-banner-h` (see `h-viewport`). */
export const DEMO_BANNER_HEIGHT = "2.5rem";

/** Headers for every demo response: no shared cache may keep it, search engines skip it. */
export const DEMO_RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
} as const;
