import { NextResponse } from "next/server";
import { isEmailAllowed, parseAllowlist } from "@/lib/auth/allowlist";
import { createClient } from "@/lib/supabase/server";

/** OAuth (PKCE) redirect target: exchanges the code for a session cookie. */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";
  // Keep the destination on retry-able failures so the next sign-in still lands there.
  const retry = next === "/" ? "" : `&next=${encodeURIComponent(next)}`;

  if (!code) return NextResponse.redirect(`${origin}/login?error=missing_code${retry}`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=exchange_failed${retry}`);

  if (!isEmailAllowed(data.user?.email, parseAllowlist(process.env.ALLOWED_EMAILS))) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=not_allowed`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
