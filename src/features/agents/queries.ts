import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import type { ConnectedAgent } from "./connected-agents";

/** The user's Connections, newest first; none where the OAuth server is off. */
export async function loadConnectedAgents(supabase: ServerClient): Promise<ConnectedAgent[]> {
  const { data, error } = await supabase.auth.oauth.listGrants();
  if (error || !data) return [];
  return [...data]
    .sort((a, b) => b.granted_at.localeCompare(a.granted_at))
    .map((grant) => ({
      clientId: grant.client.id,
      name: grant.client.name || "Unnamed agent",
      since: new Date(grant.granted_at).toLocaleDateString("en-US", {
        dateStyle: "medium",
        timeZone: "UTC",
      }),
    }));
}
