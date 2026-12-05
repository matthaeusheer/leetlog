import { authorizationServerMetadata, publicOrigin } from "@/lib/mcp/oauth";
import { authBase, authHeaders } from "@/lib/mcp/supabase-auth";

/** Supabase Auth's RFC 8414 metadata, re-issued for our origin (ADR 0019). */
export async function GET(request: Request) {
  const answer = await fetch(`${authBase()}/.well-known/oauth-authorization-server`, {
    headers: authHeaders(),
    cache: "no-store",
  });
  if (!answer.ok) {
    // Switched off in this environment's Supabase project (docs/concepts/mcp.md).
    return Response.json({ error: "oauth_server_unavailable" }, { status: 503 });
  }
  const origin = publicOrigin(request.url, request.headers);
  return Response.json(authorizationServerMetadata(await answer.json(), origin), {
    headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=300" },
  });
}
