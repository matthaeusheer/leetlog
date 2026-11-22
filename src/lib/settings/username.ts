export const USERNAME_MIN = 2;
export const USERNAME_MAX = 30;
const PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

/** What a user typed, made comparable: trimmed and lowercased. */
export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export type UsernameCheck = { ok: true; value: string } | { ok: false; error: string };

/** Mirrors the `profiles.username` check constraint. */
export function checkUsername(input: string): UsernameCheck {
  const value = normalizeUsername(input);
  if (value.length < USERNAME_MIN)
    return { ok: false, error: `Use at least ${USERNAME_MIN} characters.` };
  if (value.length > USERNAME_MAX)
    return { ok: false, error: `Use at most ${USERNAME_MAX} characters.` };
  if (!PATTERN.test(value))
    return {
      ok: false,
      error: "Start with a letter or number; use only letters, numbers, - and _.",
    };
  return { ok: true, value };
}

/**
 * The Username a new account gets before any collision handling: the email's
 * local part, lowercased and URL-safe. Mirrors `derive_username` in SQL.
 */
export function defaultUsername(email: string): string {
  const local = (email.split("@")[0] ?? "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
  const base = local.replace(/^[-_]+|[-_]+$/g, "").slice(0, 24);
  return base.length < USERNAME_MIN ? "user" : base;
}
