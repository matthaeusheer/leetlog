import "server-only";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";
import { readLimited } from "@/lib/telemetry/ingest";

/** Supabase Auth's base URL, as the server reaches it. */
export const authBase = () => `${supabaseUrl()}/auth/v1`;

/** Headers every call to Supabase Auth carries: the publishable key, for the API gateway. */
export const authHeaders = (extra: Record<string, string> = {}) => ({
  apikey: supabasePublishableKey(),
  ...extra,
});

/** The most bytes of a client's register or token request passed on. */
export const MAX_FORWARD_BYTES = 16_384;

/**
 * Passes a client's POST (register, token) on to Supabase Auth and its answer back, unchanged but
 * for hop-by-hop headers. No cookies go either way.
 */
export async function forwardPost(request: Request, path: string): Promise<Response> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_FORWARD_BYTES) {
    return Response.json({ error: "invalid_request" }, { status: 413 });
  }
  // Capped while reading: a chunked body declares no length.
  const body = await readLimited(request.body, MAX_FORWARD_BYTES);
  if (body === null) {
    return Response.json({ error: "invalid_request" }, { status: 413 });
  }
  const headers: Record<string, string> = {};
  for (const name of ["content-type", "authorization", "accept"]) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }
  const answer = await fetch(`${authBase()}${path}`, {
    method: "POST",
    headers: authHeaders(headers),
    body,
    cache: "no-store",
  });
  return new Response(await answer.text(), {
    status: answer.status,
    headers: {
      "content-type": answer.headers.get("content-type") ?? "application/json",
      "cache-control": "no-store",
    },
  });
}

/**
 * Whether this environment's Supabase project has the OAuth server on (a dashboard switch on Test
 * and Production): without it no Agent can connect, so the app does not offer it. Asked at most
 * every five minutes.
 */
export async function oauthServerEnabled(): Promise<boolean> {
  try {
    const answer = await fetch(`${authBase()}/.well-known/oauth-authorization-server`, {
      headers: authHeaders(),
      next: { revalidate: 300 },
    });
    return answer.ok;
  } catch {
    return false;
  }
}
