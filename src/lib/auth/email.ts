/** Email address rules shared by the server and the browser (no server imports). */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trimmed and lowercased; "" for anything that is not a string. */
export function normalizeEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/** A plausible address, after normalising: one `@`, a dot in the domain, at most 254 characters. */
export function isValidEmail(email: unknown): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length <= 254 && EMAIL.test(normalized);
}
