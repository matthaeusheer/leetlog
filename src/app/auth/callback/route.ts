import { NextResponse } from "next/server";
import { finishGoogleSignIn } from "@/lib/auth/finish-sign-in";
import { safeNext } from "@/lib/auth/safe-next";
import { DEMO_COOKIE } from "@/lib/demo/config";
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

  if (!(await finishGoogleSignIn(supabase, data.user))) {
    return NextResponse.redirect(`${origin}/login?error=not_allowed`);
  }
  // Signing in ends the demo.
  const response = NextResponse.redirect(`${origin}${next}`);
  response.cookies.delete(DEMO_COOKIE);
  return response;
}
