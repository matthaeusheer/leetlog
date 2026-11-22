"use server";

import { redirect } from "next/navigation";
import { createStripe } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, requireUser } from "@/lib/supabase/server";
import { deleteAccount as runDeleteAccount } from "./delete-account";

/**
 * Permanently deletes the signed-in user's account and everything they own,
 * cancelling any Stripe subscription first. Redirects to /home on success and
 * returns only on failure. `confirmation` is untrusted: it is checked here.
 */
export async function deleteAccount(confirmation: unknown): Promise<{ ok: false; error: string }> {
  const { user } = await requireUser();
  const db = createAdminClient();

  const result = await runDeleteAccount(
    {
      async loadProfile(userId) {
        const { data, error } = await db
          .from("profiles")
          .select("stripe_customer_id, stripe_subscription_id")
          .eq("user_id", userId)
          .maybeSingle();
        if (error) throw error;
        return data;
      },
      stripe() {
        const stripe = createStripe();
        return {
          cancelSubscription: (id) => stripe.subscriptions.cancel(id),
          deleteCustomer: (id) => stripe.customers.del(id),
        };
      },
      async deleteUser(userId) {
        const { error } = await db.auth.admin.deleteUser(userId);
        if (error) throw error;
      },
    },
    { user: { id: user.id, email: user.email }, confirmation: String(confirmation ?? "") },
  );
  if (!result.ok) return result;

  // The session's user no longer exists; this only clears the local cookies.
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  redirect("/home");
}
