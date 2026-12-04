import "server-only";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";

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
  const body = await request.text();
  if (body.length > MAX_FORWARD_BYTES) {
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
