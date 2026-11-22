export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 30;
// Refused: control characters, invisible format characters (zero-width, joiners, bidi overrides)
// and the blank-looking fillers. The SQL check mirrors this list as far as its regex allows.
const REFUSED = /[\p{Cc}\p{Cf}\u2800\u3164\u115F\u1160\uFFA0]/u;
const HAS_CONTENT = /[\p{L}\p{N}]/u;

/**
 * What a user typed, cleaned up: ends trimmed, every run of whitespace
 * collapsed to one space. The case is kept.
 */
export function normalizeDisplayName(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

export type DisplayNameCheck = { ok: true; value: string } | { ok: false; error: string };

/**
 * Validates a typed Display Name; mirrors the `profiles_username_format`
 * constraint (the SQL one is the safety net and a little looser). Letters of any alphabet, spaces and punctuation are fine
 * ("Peter Pan"). Display names are not unique.
 */
export function checkDisplayName(input: string): DisplayNameCheck {
  const value = normalizeDisplayName(input);
  if (REFUSED.test(value) || (value && !HAS_CONTENT.test(value)))
    return { ok: false, error: "Use letters, numbers and punctuation." };
  // Count characters as the database does (code points), so an emoji is one, not two.
  const length = [...value].length;
  if (length < DISPLAY_NAME_MIN)
    return { ok: false, error: `Use at least ${DISPLAY_NAME_MIN} characters.` };
  if (length > DISPLAY_NAME_MAX)
    return { ok: false, error: `Use at most ${DISPLAY_NAME_MAX} characters.` };
  return { ok: true, value };
}

/** Whether saving `typed` would change `saved`. Case counts: "peter" to "Peter" is a change. */
export function displayNameChanged(typed: string, saved: string): boolean {
  return normalizeDisplayName(typed) !== saved;
}

/**
 * The Display Name a new account gets: the email's local part, lowercased and
 * URL-safe. Mirrors `derive_username` in SQL.
 */
export function defaultDisplayName(email: string): string {
  const local = (email.split("@")[0] ?? "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
  const base = local.replace(/^[-_]+|[-_]+$/g, "").slice(0, 24);
  return base.length < DISPLAY_NAME_MIN ? "user" : base;
}
