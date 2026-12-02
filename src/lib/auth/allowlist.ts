import { normalizeEmail } from "./email";
import { isPersonaEmail } from "./persona-switch";

/** Parses `ALLOWED_EMAILS` (comma- or whitespace-separated, case-insensitive). */
export function parseAllowlist(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(/[\s,]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * An empty allowlist allows everyone (RLS still isolates each user's rows);
 * otherwise the email must be listed or be a persona's.
 */
export function isEmailAllowed(email: string | null | undefined, allowlist: string[]): boolean {
  if (allowlist.length === 0) return true;
  if (!email) return false;
  const normalized = normalizeEmail(email);
  // Personas (the seeded test users) are exempt so an admin can view as them; no other address is.
  return allowlist.includes(normalized) || isPersonaEmail(normalized);
}

/** `isEmailAllowed` against this deployment's `ALLOWED_EMAILS`. */
export function isAllowedEmail(email: string | null | undefined): boolean {
  return isEmailAllowed(email, parseAllowlist(process.env.ALLOWED_EMAILS));
}
