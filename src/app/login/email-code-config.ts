/**
 * The Email code's shape (ADR 0018). Mirrors `[auth.email]` in supabase/config.toml and the code
 * email's text; `email-code-config.test.ts` checks both.
 */

/** `otp_length`. */
export const CODE_LENGTH = 6;
/** `otp_expiry`: 10 minutes. */
export const CODE_EXPIRY_SECONDS = 600;

/** Exactly CODE_LENGTH digits. */
export function isCodeFormat(code: string): boolean {
  return code.length === CODE_LENGTH && /^\d+$/.test(code);
}
