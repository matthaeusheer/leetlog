import { safeNext } from "./safe-next";

// /api/stripe/webhook is called by Stripe, never by a signed-in user; it authenticates by signature.
// /api/telemetry takes beacons from any page, signed in or out; it checks the Origin instead.
// /api/extension answers the Extension with JSON: signed out it says 401 itself (ADR 0018).
// The MCP endpoint and the OAuth front (ADR 0019) are called by Agent clients without cookies:
// /api/mcp checks the Bearer token itself, the rest are Supabase Auth's. The consent page is not
// public: it needs the signed-in user.
const PUBLIC_PATHS = [
  "/home",
  "/privacy",
  "/terms",
  "/login",
  "/robots.txt",
  "/sitemap.xml",
  "/auth/callback",
  "/auth/google",
  "/auth/signout",
  "/api/stripe/webhook",
  "/api/telemetry",
  "/api/extension",
  "/api/mcp",
  "/api/oauth",
  "/oauth/authorize",
  "/.well-known",
  // Demo entry, exit and "unavailable" page. `/demo` itself answers 404 while the flag is off.
  "/demo",
];

export type RouteDecision =
  | { kind: "continue" }
  | { kind: "redirect"; to: string }
  | { kind: "signOutAndRedirect"; to: string };

/**
 * Pages that ask the Auth server who is signed in (`getViewer`), not only the token. The proxy
 * checks there too: a token still valid for a session that ended on the server would otherwise
 * pass here, be refused by the page and bounce between it and /login until the token expires.
 */
const VERIFIED_SESSION_PATHS = ["/oauth/consent"];

export function needsVerifiedSession(path: string): boolean {
  return VERIFIED_SESSION_PATHS.includes(path);
}

/** Pages Supabase can send an OAuth `code` to when it ignores our `redirectTo` and uses the Site URL. */
const STRAY_CODE_PATHS = ["/", "/home", "/login"];

/** Pages where someone signs in or up. Entering one ends the demo. */
const AUTH_PATHS = ["/login", "/auth"];

/**
 * True when this request must end demo mode (drop the `ll_demo` cookie): a real session exists,
 * or the visitor is on an auth page (login/signup, OAuth start or callback), or an OAuth `code`
 * landed on a stray page. `prefetch` requests never end it: a link prefetched in the demo must
 * not log the visitor out of it.
 */
export function endsDemo({
  path,
  search,
  signedIn,
  prefetch = false,
}: {
  path: string;
  search: string;
  signedIn: boolean;
  prefetch?: boolean;
}): boolean {
  if (signedIn) return true;
  if (prefetch) return false;
  if (AUTH_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return true;
  return STRAY_CODE_PATHS.includes(path) && new URLSearchParams(search).has("code");
}

function isPublic(path: string): boolean {
  return PUBLIC_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Decides where a request goes, given who is asking. `search` is the raw
 * query string ("" or "?…"); `to` is a path plus query string.
 * `emailAllowed` is only consulted when `signedIn`. `demo` means the demo cookie
 * is present and the flag is on; a real session always wins over it.
 */
/** A Server Action call: a POST carrying Next's `next-action` header. Nothing else is one. */
export function isServerActionRequest({
  method,
  hasActionHeader,
}: {
  method: string;
  hasActionHeader: boolean;
}): boolean {
  return method === "POST" && hasActionHeader;
}

export function routeRequest({
  path,
  search,
  signedIn,
  emailAllowed,
  demo = false,
  serverAction = false,
  sessionEnded = false,
}: {
  path: string;
  search: string;
  signedIn: boolean;
  emailAllowed: boolean;
  demo?: boolean;
  /**
   * A Server Action call (POST with `next-action`). Signed out it is let through: every action
   * checks the session itself (`requireWritableUser`, pinned by a test) and RLS scopes the data,
   * and an answer instead of a redirect lets an open form keep its text.
   */
  serverAction?: boolean;
  /** Signed in by the token, but the Auth server says the session has ended (`needsVerifiedSession`). */
  sessionEnded?: boolean;
}): RouteDecision {
  if (!signedIn && serverAction) return { kind: "continue" };
  if (!signedIn && STRAY_CODE_PATHS.includes(path)) {
    // Supabase falls back to the Site URL (usually `/`) when `redirectTo` is not on its
    // allowlist. Without this the code is dropped by the redirect to /home and the visitor
    // lands on the landing page signed out. Hand the code to the callback instead.
    const params = new URLSearchParams(search);
    const code = params.get("code");
    if (code) {
      const to = new URLSearchParams({ code, next: safeNext(params.get("next")) });
      return { kind: "redirect", to: `/auth/callback?${to}` };
    }
  }
  if (!signedIn && demo) {
    // The demo reads as a seeded user on the server, so there is no account to show.
    for (const page of ["/account", "/settings"]) {
      if (path === page || path.startsWith(`${page}/`)) return { kind: "redirect", to: "/" };
    }
    return { kind: "continue" };
  }
  if (!signedIn) {
    if (path === "/") return { kind: "redirect", to: "/home" };
    if (isPublic(path)) return { kind: "continue" };
    return { kind: "redirect", to: `/login?next=${encodeURIComponent(path + search)}` };
  }
  if (sessionEnded) {
    return { kind: "signOutAndRedirect", to: `/login?next=${encodeURIComponent(path + search)}` };
  }
  if (!emailAllowed) return { kind: "signOutAndRedirect", to: "/login?error=not_allowed" };
  if (path === "/login") {
    return { kind: "redirect", to: safeNext(new URLSearchParams(search).get("next")) };
  }
  return { kind: "continue" };
}
