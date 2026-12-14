import { NextResponse } from "next/server";
import { finishGoogleSignIn } from "@/lib/auth/finish-sign-in";
import { safeNext } from "@/lib/auth/safe-next";
import { DEMO_COOKIE } from "@/lib/demo/config";
import { createClient } from "@/lib/supabase/server";
import { captureError } from "@/lib/telemetry/server";

type Body = { credential: string; nonce: string; next?: string };

function parse(raw: unknown): Body | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { credential, nonce, next } = raw as Record<string, unknown>;
  if (typeof credential !== "string" || !credential) return null;
  if (typeof nonce !== "string" || !nonce) return null;
  return { credential, nonce, next: typeof next === "string" ? next : undefined };
}

/**
 * Google Identity Services sign-in: the login page posts the ID token Google gave it, and
 * this route turns it into a session cookie. Google's dialog then names leetlog.dev, not
 * the Supabase project (the redirect flow, `/auth/callback`, stays as the fallback).
 * Answers `{ redirect }` for the page to navigate to.
 */
export async function POST(request: Request) {
  // Same-origin only: another site posting its own token would sign the visitor into that account.
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const body = parse(await request.json().catch(() => null));
  if (!body) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: body.credential,
    nonce: body.nonce,
  });
  if (error) {
    await captureError(error, { source: "auth-google" });
    return NextResponse.json({ error: "sign_in_failed" }, { status: 401 });
  }

  if (!(await finishGoogleSignIn(supabase, data.user))) {
    return NextResponse.json({ redirect: "/login?error=not_allowed" });
  }
  // Signing in ends the demo.
  const response = NextResponse.json({ redirect: safeNext(body.next) });
  response.cookies.delete(DEMO_COOKIE);
  return response;
}
