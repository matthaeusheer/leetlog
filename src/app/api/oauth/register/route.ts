import { registrationRefusal } from "@/lib/mcp/redirect-policy";
import { forwardPost } from "@/lib/mcp/supabase-auth";

/**
 * Dynamic client registration (RFC 7591), passed on to Supabase Auth once its return addresses
 * pass the policy. Only early feedback for honest clients: Supabase's own endpoint is public, so
 * the consent page and Allow enforce the policy again (ADR 0019).
 */
export function POST(request: Request) {
  return forwardPost(request, "/oauth/clients/register", (body) => {
    const uris = (body as { redirect_uris?: unknown } | null)?.redirect_uris;
    const refusal = registrationRefusal(uris);
    return refusal ? { error: "invalid_redirect_uri", error_description: refusal } : null;
  });
}
