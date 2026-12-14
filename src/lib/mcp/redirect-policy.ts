/**
 * Where an Agent client may receive the sign-in code (ADR 0019, "Consent phishing"). Anyone can
 * register a client and name it anything, so the consent page judges a client by where the code
 * goes instead: back to an app on the user's own computer (loopback), or to a hosted client we
 * know. Pure: no fetch, no Next.
 */

/** Hosted clients with their own callback page. Add one per client, with its docs as the reason. */
export const KNOWN_CLIENT_HOSTS: Record<string, string> = {
  // Claude (app, desktop, web) custom connectors: https://claude.ai/api/mcp/auth_callback
  "claude.ai": "Claude",
  "claude.com": "Claude",
};

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type RedirectVerdict =
  /** An app on the user's own computer (Claude Code, desktop clients). */
  | { ok: true; kind: "loopback"; label: string }
  /** A hosted client on the list above. */
  | { ok: true; kind: "known"; label: string; host: string }
  | { ok: false; host: string | null };

/** Whether the sign-in code may be sent to `uri`, and how to name that place to the user. */
export function judgeRedirect(uri: string): RedirectVerdict {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return { ok: false, host: null };
  }
  // Credentials in a URL are a classic way to make a link look like it goes somewhere else.
  if (url.username || url.password) return { ok: false, host: url.host };
  if (url.protocol === "http:" && LOOPBACK.has(url.hostname)) {
    return { ok: true, kind: "loopback", label: "an app on this computer" };
  }
  const name = url.protocol === "https:" ? KNOWN_CLIENT_HOSTS[url.hostname] : undefined;
  if (name) return { ok: true, kind: "known", label: name, host: url.hostname };
  return { ok: false, host: url.host || null };
}

/** The RFC 7591 refusal for a registration naming a return address outside the policy. */
export function registrationRefusal(redirectUris: unknown): string | null {
  if (!Array.isArray(redirectUris) || redirectUris.length === 0) {
    return "redirect_uris is required.";
  }
  const refused = redirectUris.filter((uri) => typeof uri !== "string" || !judgeRedirect(uri).ok);
  return refused.length
    ? `LeetLog sends sign-in codes only to localhost or to known clients (${Object.keys(KNOWN_CLIENT_HOSTS).join(", ")}). Refused: ${refused.map(String).join(", ")}`
    : null;
}
