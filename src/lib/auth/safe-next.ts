/** A stand-in origin: a path that resolves anywhere else would leave the site. */
const ORIGIN = "https://same-site.invalid";

/** Control characters (browsers strip tab and newlines from URLs) and backslashes (read as `/`). */
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what this refuses
const UNSAFE = /[\u0000-\u001f\u007f\\]/;

/**
 * A post-sign-in destination, only if it stays on this site: a path starting with a single `/`.
 * Refused, raw or percent-encoded: backslashes and control characters (`/\t/evil.com` becomes
 * `//evil.com` in a browser), and an encoded second slash. What is left must still resolve to this
 * site. Anything else falls back to `/`.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next?.startsWith("/") || next.startsWith("//")) return "/";
  let decoded: string;
  try {
    decoded = decodeURIComponent(next);
  } catch {
    return "/";
  }
  if (UNSAFE.test(next) || UNSAFE.test(decoded) || decoded.startsWith("//")) return "/";
  if (new URL(next, ORIGIN).origin !== ORIGIN) return "/";
  return next;
}
