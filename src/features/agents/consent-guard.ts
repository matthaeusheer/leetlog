import { judgeRedirect } from "@/lib/mcp/redirect-policy";

/** The slice of supabase-js's OAuth API the guard needs (a fake in tests). */
type OAuthDetails = {
  getAuthorizationDetails(id: string): Promise<{ data: unknown; error: unknown }>;
};

/**
 * Whether Allow may approve `authorizationId`: its code must go where the policy trusts. Checked in
 * the action itself, not only on the page, as an Allow can be posted without it (ADR 0019).
 */
export async function mayApprove(oauth: OAuthDetails, authorizationId: string): Promise<boolean> {
  const { data, error } = await oauth.getAuthorizationDetails(authorizationId);
  if (error || typeof data !== "object" || data === null) return false;
  const target = (data as { redirect_uri?: unknown }).redirect_uri;
  return typeof target === "string" && judgeRedirect(target).ok;
}
