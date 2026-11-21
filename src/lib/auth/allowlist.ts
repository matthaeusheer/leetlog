/** Parses `ALLOWED_EMAILS` (comma- or whitespace-separated, case-insensitive). */
export function parseAllowlist(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(/[\s,]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * An empty allowlist allows everyone (RLS still isolates each user's rows);
 * otherwise the email must be listed.
 */
export function isEmailAllowed(email: string | null | undefined, allowlist: string[]): boolean {
  if (allowlist.length === 0) return true;
  if (!email) return false;
  return allowlist.includes(email.trim().toLowerCase());
}
