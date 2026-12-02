import { NextResponse } from "next/server";
import { afterSignIn } from "@/lib/auth/after-sign-in";
import { safeNext } from "@/lib/auth/safe-next";
import { createClient } from "@/lib/supabase/server";
import { captureError } from "@/lib/telemetry/server";

/** OAuth (PKCE) redirect target: exchanges the code for a session cookie. */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));
  // Keep the destination on retry-able failures so the next sign-in still lands there.
  const retry = next === "/" ? "" : `&next=${encodeURIComponent(next)}`;

  if (!code) return NextResponse.redirect(`${origin}/login?error=missing_code${retry}`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    await captureError(error, { source: "auth-callback" });
    return NextResponse.redirect(`${origin}/login?error=exchange_failed${retry}`);
  }

  const response = NextResponse.redirect(`${origin}${next}`);
  const outcome = await afterSignIn({
    supabase,
    user: data.user,
    method: "google",
    cookies: response.cookies,
  });
  if (!outcome.ok) return NextResponse.redirect(`${origin}/login?error=not_allowed`);
  return response;
}
