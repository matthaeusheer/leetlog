import { safeNext } from "@/lib/auth/safe-next";
import type { SendEmailCodeResult, VerifyEmailCodeResult } from "./email-code-actions";

/**
 * What /login shows for its search params: heading, mode switch link, and notice.
 * `not_allowed` only occurs on deployments that set `ALLOWED_EMAILS` (e.g. the Test environment).
 */
export type LoginView = {
  heading: string;
  switchPrompt: string;
  switchLabel: string;
  switchHref: string;
  notice: LoginNotice;
};

/** The invite-only notice, an error message, or nothing. */
export type LoginNotice = { kind: "not_allowed" } | { kind: "error"; message: string } | null;

/** By `?error=` on /login (Google callback) and by Email code result kind. */
const ERRORS: Record<string, string> = {
  exchange_failed: "Login failed. Try again.",
  missing_code: "Login was interrupted. Try again.",
  invalid_email: "Enter a valid email address.",
  rate_limited: "Too many codes requested, try again in a few minutes.",
  wrong_code: "That code isn't right. Check it and try again.",
  expired: "That code has expired. Send a new one.",
};

function noticeFor(error: string | undefined): LoginNotice {
  if (!error) return null;
  if (error === "not_allowed") return { kind: "not_allowed" };
  return { kind: "error", message: ERRORS[error] ?? "Something went wrong." };
}

/** The notice for an Email code server action's result, as /login shows it for `?error=`. */
export function emailCodeNotice(result: SendEmailCodeResult | VerifyEmailCodeResult): LoginNotice {
  return result.kind === "sent" || result.kind === "ok" ? null : noticeFor(result.kind);
}

/** A search param value, if it is a single string (repeated params arrive as arrays). */
export function param(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function loginView({
  mode,
  error,
  next,
}: {
  mode?: string;
  error?: string;
  next?: string;
}): LoginView {
  const signup = mode === "signup";

  const switchParams = new URLSearchParams();
  if (!signup) switchParams.set("mode", "signup");
  if (next && safeNext(next) === next) switchParams.set("next", next);
  const query = switchParams.toString();

  return {
    heading: signup ? "Create your account" : "Log in to LeetLog",
    switchPrompt: signup ? "Already have an account?" : "New to LeetLog?",
    switchLabel: signup ? "Log in" : "Sign up",
    switchHref: query ? `/login?${query}` : "/login",
    notice: noticeFor(error),
  };
}
