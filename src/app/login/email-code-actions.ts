"use server";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { afterSignIn } from "@/lib/auth/after-sign-in";
import { isAllowedEmail } from "@/lib/auth/allowlist";
import { isValidEmail, normalizeEmail } from "@/lib/auth/email";
import { safeNext } from "@/lib/auth/safe-next";
import { createClient, createSessionlessClient } from "@/lib/supabase/server";
import { captureError } from "@/lib/telemetry/server";
import { CODE_EXPIRY_SECONDS, isCodeFormat } from "./email-code-config";

/** Email code sign-in (ADR 0018): both steps run here, so the session cookie is set server-side. */

export type SendEmailCodeResult = {
  kind: "sent" | "invalid_email" | "not_allowed" | "rate_limited" | "error";
};
export type VerifyEmailCodeResult =
  | { kind: "ok"; next: string }
  | { kind: "wrong_code" | "expired" | "not_allowed" | "rate_limited" | "error" };

/**
 * When the last code went out and to which address (`<epoch ms>:<sha256 of the address>`): tells
 * an expired code from a wrong one. Kept a day, so a code tried hours later still reads expired.
 */
const SENT_COOKIE = "ll_code_sent";
const SENT_COOKIE_MAX_AGE = 86_400;
/** The code's lifetime, less a little slack for clock and request time. */
const CODE_LIFETIME_MS = CODE_EXPIRY_SECONDS * 1000 - 10_000;
const RATE_LIMITS = new Set(["over_email_send_rate_limit", "over_request_rate_limit"]);
/**
 * Rate limits are App errors of their own source: Supabase sees the server's IP for every
 * visitor, so a limit hit can lock everyone out (runbook 6.4).
 */
const RATE_LIMIT_SOURCE = "email-code-rate-limit";

const addressHash = (address: string) => createHash("sha256").update(address).digest("hex");

/** When the last code to `address` went out (epoch ms), if this browser sent it. */
function sentAt(cookie: string | undefined, address: string): number | null {
  const [time, hash] = cookie?.split(":") ?? [];
  const at = Number(time);
  return hash === addressHash(address) && at > 0 ? at : null;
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
  if (!isValidEmail(address)) return { kind: "invalid_email" };
  if (!isAllowedEmail(address)) return { kind: "not_allowed" };

  // Sessionless: sending starts no session here, and leaves no PKCE verifier cookie behind.
  const { error } = await createSessionlessClient().auth.signInWithOtp({
    email: address,
    options: { shouldCreateUser: true },
  });
  if (error) {
    const code = errorCode(error);
    if (code && RATE_LIMITS.has(code)) {
      await captureError(error, { source: RATE_LIMIT_SOURCE });
      return { kind: "rate_limited" };
    }
    if (code === "validation_failed" || code === "email_address_invalid") {
      return { kind: "invalid_email" };
    }
    await captureError(error, { source: "email-code-send" });
    return { kind: "error" };
  }
  (await cookies()).set(SENT_COOKIE, `${Date.now()}:${addressHash(address)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SENT_COOKIE_MAX_AGE,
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
  if (!isValidEmail(address)) return { kind: "error" };
  const token = typeof code === "string" ? code.replace(/\s/g, "") : "";
  if (!isCodeFormat(token)) return { kind: "wrong_code" };
  if (!isAllowedEmail(address)) return { kind: "not_allowed" };

  const supabase = await createClient();
  const cookieStore = await cookies();
  const { data, error } = await supabase.auth.verifyOtp({ email: address, token, type: "email" });
  if (error) {
    const reason = errorCode(error);
    // Supabase answers a wrong code and an expired one alike; the send time tells them apart.
    // Unknown (another address, another browser, over a day ago): wrong.
    if (reason === "otp_expired") {
      const at = sentAt(cookieStore.get(SENT_COOKIE)?.value, address);
      const expired = at !== null && Date.now() - at >= CODE_LIFETIME_MS;
      return { kind: expired ? "expired" : "wrong_code" };
    }
    if (reason && RATE_LIMITS.has(reason)) {
      await captureError(error, { source: RATE_LIMIT_SOURCE });
      return { kind: "rate_limited" };
    }
    await captureError(error, { source: "email-code-verify" });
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
