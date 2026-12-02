"use server";

import { cookies } from "next/headers";
import { afterSignIn } from "@/lib/auth/after-sign-in";
import { isEmailAllowed, parseAllowlist } from "@/lib/auth/allowlist";
import { safeNext } from "@/lib/auth/safe-next";
import { createClient, createSessionlessClient } from "@/lib/supabase/server";
import { captureError } from "@/lib/telemetry/server";

/** Email code sign-in (ADR 0018): both steps run here, so the session cookie is set server-side. */

export type SendEmailCodeResult = {
  kind: "sent" | "invalid_email" | "not_allowed" | "rate_limited" | "error";
};
export type VerifyEmailCodeResult =
  | { kind: "ok"; next: string }
  | { kind: "wrong_code" | "expired" | "not_allowed" | "error" };

/** When the last code went out (epoch ms): tells an expired code from a wrong one. */
const SENT_COOKIE = "ll_code_sent";
/** `otp_expiry` in supabase/config.toml, less a little slack for clock and request time. */
const CODE_LIFETIME_MS = 600_000 - 10_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^\d{6}$/;
const RATE_LIMITS = new Set(["over_email_send_rate_limit", "over_request_rate_limit"]);

function normalizeEmail(email: unknown): string | null {
  const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
  return normalized.length <= 254 && EMAIL.test(normalized) ? normalized : null;
}

function isAllowed(email: string): boolean {
  return isEmailAllowed(email, parseAllowlist(process.env.ALLOWED_EMAILS));
}

function errorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : undefined;
}

/**
 * Step 1: emails a 6-digit code. The allowlist is checked first, so an address not on it gets no
 * email and no auth user. The first code for an address creates the account.
 */
export async function sendEmailCode(email: unknown): Promise<SendEmailCodeResult> {
  const address = normalizeEmail(email);
  if (!address) return { kind: "invalid_email" };
  if (!isAllowed(address)) return { kind: "not_allowed" };

  // Sessionless: sending starts no session here, and leaves no PKCE verifier cookie behind.
  const { error } = await createSessionlessClient().auth.signInWithOtp({
    email: address,
    options: { shouldCreateUser: true },
  });
  if (error) {
    const code = errorCode(error);
    if (code && RATE_LIMITS.has(code)) return { kind: "rate_limited" };
    if (code === "validation_failed" || code === "email_address_invalid") {
      return { kind: "invalid_email" };
    }
    await captureError(error, { source: "email-code-send" });
    return { kind: "error" };
  }
  (await cookies()).set(SENT_COOKIE, String(Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 3600,
  });
  return { kind: "sent" };
}

/**
 * Step 2: checks the code and signs in. Then the same steps as the Google callback (allowlist
 * again, Sign-up and Login events, ending the Demo). `ok` carries the safe `next` to go to.
 */
export async function verifyEmailCode(
  email: unknown,
  code: unknown,
  next?: unknown,
): Promise<VerifyEmailCodeResult> {
  const address = normalizeEmail(email);
  if (!address) return { kind: "error" };
  const token = typeof code === "string" ? code.replace(/\s/g, "") : "";
  if (!CODE.test(token)) return { kind: "wrong_code" };
  if (!isAllowed(address)) return { kind: "not_allowed" };

  const supabase = await createClient();
  const cookieStore = await cookies();
  const { data, error } = await supabase.auth.verifyOtp({ email: address, token, type: "email" });
  if (error) {
    const reason = errorCode(error);
    // Supabase answers a wrong code and an expired one alike; the send time tells them apart.
    if (reason === "otp_expired") {
      const sentAt = Number(cookieStore.get(SENT_COOKIE)?.value);
      const expired = sentAt > 0 && Date.now() - sentAt >= CODE_LIFETIME_MS;
      return { kind: expired ? "expired" : "wrong_code" };
    }
    if (!reason || !RATE_LIMITS.has(reason)) {
      await captureError(error, { source: "email-code-verify" });
    }
    return { kind: "error" };
  }

  const outcome = await afterSignIn({
    supabase,
    user: data.user,
    method: "email",
    cookies: cookieStore,
  });
  if (!outcome.ok) return { kind: "not_allowed" };
  cookieStore.delete(SENT_COOKIE);
  return { kind: "ok", next: safeNext(typeof next === "string" ? next : null) };
}
