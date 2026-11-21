const PUBLIC_PATHS = ["/home", "/privacy", "/terms", "/login", "/auth/callback"];

export type RouteDecision =
  | { kind: "continue" }
  | { kind: "redirect"; to: string }
  | { kind: "signOutAndRedirect"; to: string };

function isPublic(path: string): boolean {
  return PUBLIC_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Decides where a request goes, given who is asking. `to` is a path plus
 * query string. `emailAllowed` is only consulted when `signedIn`.
 */
export function routeRequest({
  path,
  signedIn,
  emailAllowed,
}: {
  path: string;
  signedIn: boolean;
  emailAllowed: boolean;
}): RouteDecision {
  if (!signedIn) {
    if (path === "/") return { kind: "redirect", to: "/home" };
    if (isPublic(path)) return { kind: "continue" };
    return { kind: "redirect", to: `/login?next=${encodeURIComponent(path)}` };
  }
  if (!emailAllowed) return { kind: "signOutAndRedirect", to: "/login?error=not_allowed" };
  if (path === "/login") return { kind: "redirect", to: "/" };
  return { kind: "continue" };
}
