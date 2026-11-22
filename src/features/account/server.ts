import "server-only";
import { createStripe } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { type DeleteAccountDeps, deleteAccount } from "./delete-account";

/** Real clients for account deletion. Admin access stays in this server-only module. */
function deps(): DeleteAccountDeps {
  const db = createAdminClient();
  return {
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
    async forgetBilling(userId) {
      const { error } = await db
        .from("profiles")
        .update({ plan: "free", stripe_customer_id: null, stripe_subscription_id: null })
        .eq("user_id", userId);
      if (error) throw error;
    },
    async deleteUser(userId) {
      const { error } = await db.auth.admin.deleteUser(userId);
      if (error) throw error;
    },
  };
}

export function deleteAccountForUser(
  user: { id: string; email: string | undefined },
  confirmation: string,
) {
  return deleteAccount(deps(), { user, confirmation });
}
