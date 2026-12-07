/**
 * NeetCode's Firebase ID token for the import (#513). The detector reads it off the page's own
 * `neetcode.io/api` calls (`Authorization: Bearer`); else Firebase's IndexedDB holds it. Kept in
 * the neetcode.io content script's memory only: never stored, logged or sent to the background.
 */
import { isObject } from "../is-object";
import { SITE_ORIGINS } from "../sites";

/** A token this close to expiring is not used: the call might outlive it. */
const MARGIN_MS = 60_000;
const BEARER = /^Bearer\s+(\S+)$/i;

function authorization(headers: unknown): string | null {
  if (headers instanceof Headers) return headers.get("authorization");
  const pairs = Array.isArray(headers) ? headers : isObject(headers) ? Object.entries(headers) : [];
  for (const pair of pairs) {
    if (!Array.isArray(pair)) continue;
    const [name, value] = pair;
    if (String(name).toLowerCase() === "authorization" && typeof value === "string") return value;
  }
  return null;
}

/** The Bearer token a call to `https://neetcode.io/api/…` carries; null for anything else. */
export function bearerToken(url: string, headers: unknown): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.origin !== SITE_ORIGINS.neetcode || !parsed.pathname.startsWith("/api/"))
      return null;
  } catch {
    return null;
  }
  return BEARER.exec(authorization(headers)?.trim() ?? "")?.[1] ?? null;
}

/** The signed-in user's access token among `firebaseLocalStorage` records, if still valid. */
export function firebaseToken(records: unknown[], now: number): string | null {
  for (const record of records) {
    const user = isObject(record) ? record.value : null;
    const manager = isObject(user) ? user.stsTokenManager : null;
    if (!isObject(manager)) continue;
    const { accessToken, expirationTime } = manager;
    if (typeof accessToken !== "string" || !accessToken) continue;
    if (typeof expirationTime === "number" && expirationTime - MARGIN_MS > now) return accessToken;
  }
  return null;
}

/** A JWT's `exp` in ms; null when it can't be read. */
function expiresAt(token: string): number | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * The token the tab sends: the one the page used last, else the stored one. A token NeetCode
 * refused (401) is never sent again, so a 401 makes the tab look for a fresh one.
 */
export function tokenKeeper({
  stored,
  now,
}: {
  stored: () => Promise<string | null>;
  now: () => number;
}) {
  let captured: string | null = null;
  const refused = new Set<string>();
  const usable = (token: string | null): token is string => {
    if (!token || refused.has(token)) return false;
    const exp = expiresAt(token);
    return exp === null || exp - MARGIN_MS > now();
  };
  return {
    capture(token: string) {
      if (!refused.has(token)) captured = token;
    },
    refused(token: string) {
      refused.add(token);
      if (captured === token) captured = null;
    },
    async get(): Promise<string | null> {
      if (usable(captured)) return captured;
      try {
        const token = await stored();
        return usable(token) ? token : null;
      } catch {
        return null;
      }
    },
  };
}

export type TokenKeeper = ReturnType<typeof tokenKeeper>;
