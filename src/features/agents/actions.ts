"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireWritableUser, type ServerClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { isAuthorizationId, isClientId } from "./authorization-id";
import { mayApprove } from "./consent-guard";

const FAILED = "That request expired. Start the connection again from your Agent.";
const UNTRUSTED = "LeetLog does not send sign-ins to this app's address.";

/** Allow or Deny on the consent page: Supabase answers with the client's callback URL. */
async function decide(
  supabase: ServerClient,
  authorizationId: string,
  allow: boolean,
): Promise<ActionResult> {
  if (!isAuthorizationId(authorizationId)) return { ok: false, error: FAILED };
  if (allow && !(await mayApprove(supabase.auth.oauth, authorizationId))) {
    return { ok: false, error: UNTRUSTED };
  }
  const { data, error } = allow
    ? await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
    : await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
  if (error || !data?.redirect_url) return { ok: false, error: FAILED };
  if (allow) revalidatePath("/account");
  redirect(data.redirect_url);
}

export async function allowAgent(authorizationId: string): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  return decide(writable.supabase, authorizationId, true);
}

export async function denyAgent(authorizationId: string): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  return decide(writable.supabase, authorizationId, false);
}

/** Ends a Connection: the Agent's next request is refused (ADR 0019). */
export async function revokeAgent(clientId: string): Promise<ActionResult> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  if (!isClientId(clientId)) return { ok: false, error: "That is not a connected agent." };
  const { error } = await writable.supabase.auth.oauth.revokeGrant({ clientId });
  if (error) return { ok: false, error: "Could not revoke it. Try again." };
  revalidatePath("/account");
  return { ok: true, data: null };
}
