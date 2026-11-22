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
 * `emailAllowed` is only consulted when `signedIn`.
 */
export function routeRequest({
  path,
  search,
  signedIn,
  emailAllowed,
}: {
  path: string;
  search: string;
  signedIn: boolean;
  emailAllowed: boolean;
}): RouteDecision {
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
