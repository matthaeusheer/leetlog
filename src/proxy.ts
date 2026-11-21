import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { isEmailAllowed, parseAllowlist } from "@/lib/auth/allowlist";
import { routeRequest } from "@/lib/auth/route-request";

/**
 * Refreshes the Supabase session cookie on every request and carries out the
 * routing decision from `routeRequest` (which holds all the path rules).
 * RLS in Postgres remains the real security boundary.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Do not run code between createServerClient and getUser(): it refreshes the session.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const decision = routeRequest({
    path: request.nextUrl.pathname,
    signedIn: Boolean(user),
    emailAllowed: isEmailAllowed(user?.email, parseAllowlist(process.env.ALLOWED_EMAILS)),
  });

  if (decision.kind === "continue") return response;

  if (decision.kind === "signOutAndRedirect") await supabase.auth.signOut();

  // Carry the refreshed (or cleared) session cookies onto the redirect,
  // otherwise a token refreshed on this request is lost.
  const redirect = NextResponse.redirect(new URL(decision.to, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
