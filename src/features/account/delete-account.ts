/** What deleting an account needs from the outside world (real clients are wired in `server.ts`). */
export type DeleteAccountDeps = {
  loadProfile(
    userId: string,
  ): Promise<{ stripe_customer_id: string | null; stripe_subscription_id: string | null } | null>;
  /** Created lazily so deployments without Stripe keys can still delete Free accounts. */
  stripe(): {
    cancelSubscription(id: string): Promise<unknown>;
    deleteCustomer(id: string): Promise<unknown>;
  };
  /** Clears the Stripe ids and Plan once Stripe no longer knows the user, so a failed delete leaves no dead ids. */
  forgetBilling(userId: string): Promise<unknown>;
  deleteUser(userId: string): Promise<unknown>;
};

export type DeleteAccountResult = { ok: true } | { ok: false; error: string };

/** Whether the typed text is the account email (trimmed, case-insensitive). Shared with the dialog. */
export const confirmationMatches = (typed: string, email: string) =>
  typed.trim().toLowerCase() === email.toLowerCase();

const isMissing = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  (error as { code?: unknown }).code === "resource_missing";

/** Runs a Stripe call, treating "already gone" as success and any other failure as fatal. */
async function tolerateMissing(call: () => Promise<unknown>) {
  try {
    await call();
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
}

/**
 * Deletes the signed-in user's account. Stripe goes first so a billing failure
 * leaves the account intact and retryable; deleting the user then cascades to
 * every row they own.
 */
export async function deleteAccount(
  deps: DeleteAccountDeps,
  input: { user: { id: string; email: string | undefined }; confirmation: string },
): Promise<DeleteAccountResult> {
  const { user, confirmation } = input;
  if (!user.email || !confirmationMatches(confirmation, user.email)) {
    return { ok: false, error: "Type your account email to confirm." };
  }

  let profile: Awaited<ReturnType<DeleteAccountDeps["loadProfile"]>>;
  try {
    profile = await deps.loadProfile(user.id);
  } catch (error) {
    console.error("account deletion: loading the profile failed", error);
    return {
      ok: false,
      error: "We could not load your account. Nothing was deleted, please try again.",
    };
  }

  let billingCancelled = false;
  if (profile?.stripe_customer_id || profile?.stripe_subscription_id) {
    try {
      const stripe = deps.stripe();
      const { stripe_subscription_id: sub, stripe_customer_id: customer } = profile;
      if (sub) await tolerateMissing(() => stripe.cancelSubscription(sub));
      if (customer) await tolerateMissing(() => stripe.deleteCustomer(customer));
      await deps.forgetBilling(user.id);
      billingCancelled = true;
    } catch (error) {
      console.error("account deletion: Stripe cleanup failed", error);
      return {
        ok: false,
        error: "We could not cancel your billing. Nothing was deleted, please try again.",
      };
    }
  }

  try {
    await deps.deleteUser(user.id);
  } catch (error) {
    console.error("account deletion: deleting the user failed", error);
    return {
      ok: false,
      error: billingCancelled
        ? "Your billing was cancelled but we could not delete your account. Please try again."
        : "We could not delete your account. Your data is intact, please try again.",
    };
  }
  return { ok: true };
}
