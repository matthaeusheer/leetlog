import { safeNext } from "@/lib/auth/safe-next";

/**
 * What /login shows for its search params: heading, mode switch link, and notice.
 * `not_allowed` only occurs on deployments that set `ALLOWED_EMAILS` (e.g. the Test environment).
 */
export type LoginView = {
  heading: string;
  switchPrompt: string;
  switchLabel: string;
  switchHref: string;
  notice: { kind: "not_allowed" } | { kind: "error"; message: string } | null;
};

const ERRORS: Record<string, string> = {
  exchange_failed: "Login failed. Try again.",
  missing_code: "Login was interrupted. Try again.",
};

/** `next` if it is a same-origin path, else "/" (never `//host` or a full URL). */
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
    notice: !error
      ? null
      : error === "not_allowed"
        ? { kind: "not_allowed" }
        : { kind: "error", message: ERRORS[error] ?? "Something went wrong." },
  };
}
