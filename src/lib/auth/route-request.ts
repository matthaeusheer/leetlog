import { safeNext } from "./safe-next";

// /api/stripe/webhook is called by Stripe, never by a signed-in user; it authenticates by signature.
const PUBLIC_PATHS = [
  "/home",
  "/privacy",
  "/terms",
  "/login",
  "/robots.txt",
  "/sitemap.xml",
  "/auth/callback",
  "/auth/signout",
  "/api/stripe/webhook",
  // Demo entry, exit and "unavailable" page. `/demo` itself answers 404 while the flag is off.
  "/demo",
];

export type RouteDecision =
  | { kind: "continue" }
  | { kind: "redirect"; to: string }
  | { kind: "signOutAndRedirect"; to: string };

function isPublic(path: string): boolean {
  return PUBLIC_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Decides where a request goes, given who is asking. `search` is the raw
 * query string ("" or "?…"); `to` is a path plus query string.
 * `emailAllowed` is only consulted when `signedIn`. `demo` means the demo cookie
 * is present and the flag is on; a real session always wins over it.
 */
export function routeRequest({
  path,
  search,
  signedIn,
  emailAllowed,
  demo = false,
}: {
  path: string;
  search: string;
  signedIn: boolean;
  emailAllowed: boolean;
  demo?: boolean;
}): RouteDecision {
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
  if (!emailAllowed) return { kind: "signOutAndRedirect", to: "/login?error=not_allowed" };
  if (path === "/login") {
    return { kind: "redirect", to: safeNext(new URLSearchParams(search).get("next")) };
  }
  return { kind: "continue" };
}
