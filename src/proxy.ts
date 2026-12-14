import { createServerClient } from "@supabase/ssr";
import { isAuthApiError, isAuthSessionMissingError } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { isEmailAllowed, parseAllowlist } from "@/lib/auth/allowlist";
import {
  endsDemo,
  isServerActionRequest,
  needsVerifiedSession,
  routeRequest,
} from "@/lib/auth/route-request";
import { DEMO_COOKIE, DEMO_RESPONSE_HEADERS, isDemoEnabled } from "@/lib/demo/config";

/**
 * Refreshes the Supabase session cookie on every request and carries out the
 * routing decision from `routeRequest` (which holds all the path rules).
 * RLS in Postgres remains the real security boundary.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Cache headers (Cache-Control: no-store, …) Supabase sends with refreshed
  // auth cookies, so no CDN stores a response that carries a session.
  const cacheHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          Object.assign(cacheHeaders, headers);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(cacheHeaders)) response.headers.set(key, value);
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims(): it refreshes the session.
  // getClaims checks the token locally (about 3 ms) where getUser() is a round trip to Auth
  // (about 90 ms) on every request; Server Actions still verify with the Auth server.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims ? { email: data.claims.email } : null;

  // Pages that ask the Auth server (consent) are checked the same way here, so a token whose
  // session has ended is cleared instead of bouncing between the page and /login. Only a clear
  // "no" from Auth counts (session gone, user deleted or banned, bad token): a network error must
  // not sign anyone out.
  let sessionEnded = false;
  if (user && needsVerifiedSession(request.nextUrl.pathname)) {
    const { error } = await supabase.auth.getUser();
    sessionEnded =
      isAuthSessionMissingError(error) ||
      (isAuthApiError(error) && (error.status === 401 || error.status === 403));
  }

  // Signing in ends the demo, however it happened (Google callback, password, a refresh after
  // one), and so does merely entering an auth page (login, signup, OAuth callback): the flag
  // cookie is dropped. Prefetches are exempt: they must not end a demo the visitor still sits in.
  const prefetch =
    request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
  const ends = endsDemo({
    path: request.nextUrl.pathname,
    search: request.nextUrl.search,
    signedIn: Boolean(user),
    prefetch,
  });
  const staleDemoCookie = ends && request.cookies.has(DEMO_COOKIE);

  // The demo cookie counts only with the flag on, no real session and not on its way out.
  const demo = !user && !ends && isDemoEnabled() && request.cookies.has(DEMO_COOKIE);

  const decision = routeRequest({
    path: request.nextUrl.pathname,
    search: request.nextUrl.search,
    signedIn: Boolean(user),
    emailAllowed: isEmailAllowed(user?.email, parseAllowlist(process.env.ALLOWED_EMAILS)),
    demo,
    serverAction: isServerActionRequest({
      method: request.method,
      hasActionHeader: request.headers.has("next-action"),
    }),
    sessionEnded,
  });

  if (decision.kind === "continue") {
    if (staleDemoCookie) response.cookies.delete(DEMO_COOKIE);
    // No shared cache may keep demo pages, and search engines must not index them.
    if (demo) {
      for (const [key, value] of Object.entries(DEMO_RESPONSE_HEADERS)) {
        response.headers.set(key, value);
      }
    }
    return response;
  }

  // Local scope always clears the cookies, even if revoking on the server fails;
  // otherwise a failed revoke would loop between the proxy and /login.
  if (decision.kind === "signOutAndRedirect") await supabase.auth.signOut({ scope: "local" });

  // Carry the refreshed (or cleared) session cookies onto the redirect,
  // otherwise a token refreshed on this request is lost.
  const redirect = NextResponse.redirect(new URL(decision.to, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  for (const [key, value] of Object.entries(cacheHeaders)) redirect.headers.set(key, value);
  if (staleDemoCookie) redirect.cookies.delete(DEMO_COOKIE);
  return redirect;
}

export const config = {
  // Skipped: static assets and the generated brand files (share images, icons, manifest),
  // which crawlers and browsers fetch signed out and which carry no session.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|opengraph-image|twitter-image|apple-icon|maskable-icon|icon/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
