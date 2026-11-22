"use server";

import { redirect } from "next/navigation";
import { createClient, requireUser } from "@/lib/supabase/server";
import { deleteAccountForUser } from "./server";

/**
 * Permanently deletes the signed-in user's account and everything they own,
 * cancelling any Stripe subscription first. Redirects to /home on success and
 * returns only on failure. `confirmation` is untrusted: it is checked there.
 */
export async function deleteAccount(confirmation: unknown): Promise<{ ok: false; error: string }> {
  const { user } = await requireUser();
  let result: Awaited<ReturnType<typeof deleteAccountForUser>>;
  try {
    result = await deleteAccountForUser(
      { id: user.id, email: user.email },
      String(confirmation ?? ""),
    );
  } catch (error) {
    console.error("account deletion failed", error);
    return { ok: false, error: "Account deletion is unavailable right now. Try again later." };
  }
  if (!result.ok) return result;

  // The session's user no longer exists; this only clears the local cookies.
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  redirect("/home");
}
