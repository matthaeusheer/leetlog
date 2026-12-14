/**
 * LeetLog fronts Supabase Auth's OAuth 2.1 server on its own origin (ADR 0019). Pure helpers: no
 * fetch, no Next.
 */

import { judgeRedirect } from "./redirect-policy";

/** Where the MCP endpoint lives; also the protected resource's path. */
export const MCP_PATH = "/api/mcp";
export const CONSENT_PATH = "/oauth/consent";
export const AUTHORIZE_PATH = "/oauth/authorize";
export const TOKEN_PATH = "/api/oauth/token";
export const REGISTER_PATH = "/api/oauth/register";
export const RESOURCE_METADATA_PATH = "/.well-known/oauth-protected-resource";

/**
 * The origin clients reached us on, from the proxy's forwarded headers when there are any (Vercel,
 * a dev server reached over Tailscale), else the request URL's own.
 */
export function publicOrigin(url: string, headers: Headers): string {
  const own = new URL(url);
  const host = headers.get("x-forwarded-host")?.split(",")[0]?.trim() || headers.get("host");
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return own.origin;
  const forwarded = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto =
    forwarded === "http" || forwarded === "https" ? forwarded : own.protocol.slice(0, -1);
  return `${proto}://${host}`;
}

/** RFC 9728: what the MCP endpoint is and who issues its tokens (us, fronting Supabase). */
export function protectedResourceMetadata(origin: string) {
  return {
    resource: `${origin}${MCP_PATH}`,
    authorization_servers: [origin],
    bearer_methods_supported: ["header"],
    resource_name: "LeetLog",
    resource_documentation:
      "https://github.com/matthaeusheer/leetlog/blob/main/docs/concepts/mcp.md",
  };
}

/**
 * Supabase's RFC 8414 metadata, re-issued for our origin: the browser and the client only ever
 * talk to LeetLog. The token check stays Supabase's (its `jwks_uri` is kept).
 */
export function authorizationServerMetadata(
  supabase: Record<string, unknown>,
  origin: string,
): Record<string, unknown> {
  return {
    ...supabase,
    issuer: origin,
    authorization_endpoint: `${origin}${AUTHORIZE_PATH}`,
    token_endpoint: `${origin}${TOKEN_PATH}`,
    registration_endpoint: `${origin}${REGISTER_PATH}`,
    // Not fronted: an Agent needs neither.
    userinfo_endpoint: undefined,
  };
}

/** The `WWW-Authenticate` header of a 401 from the MCP endpoint (RFC 9728 §5.1). */
export function bearerChallenge(origin: string, error?: "invalid_token"): string {
  const parts = [`resource_metadata="${origin}${RESOURCE_METADATA_PATH}${MCP_PATH}"`];
  if (error) parts.unshift(`error="${error}"`);
  return `Bearer ${parts.join(", ")}`;
}

/**
 * Where to send the browser after Supabase answered an authorize request: our consent page when
 * it started one (it redirects to its Site URL's consent path, which may not be us), else wherever
 * it pointed (an error back to the client) if the redirect policy allows it, else nowhere (answer
 * its body as is). Clients can register at Supabase directly with any return address, and
 * Supabase sends errors there: passing those on unchecked made our origin an open redirect.
 */
export function afterAuthorize(
  location: string | null,
  origin: string,
):
  | { kind: "consent"; to: string }
  | { kind: "pass"; to: string }
  | { kind: "refused" }
  | { kind: "none" } {
  if (!location) return { kind: "none" };
  let url: URL;
  try {
    url = new URL(location, origin);
  } catch {
    return { kind: "none" };
  }
  const id = url.searchParams.get("authorization_id");
  if (url.pathname.endsWith(CONSENT_PATH) && id) {
    return {
      kind: "consent",
      to: `${origin}${CONSENT_PATH}?${new URLSearchParams({ authorization_id: id })}`,
    };
  }
  const to = url.toString();
  if (url.origin !== origin && !judgeRedirect(to).ok) return { kind: "refused" };
  return { kind: "pass", to };
}
