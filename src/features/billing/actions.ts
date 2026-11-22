"use server";

import { redirect } from "next/navigation";
import { parseCheckoutPlan } from "@/lib/billing/policy";
import { requireWritableUser } from "@/lib/supabase/server";
import { checkoutUrlForCurrentUser, portalUrlForCurrentUser } from "./server";

type Failure = { ok: false; error: string };

/**
 * Starts hosted Checkout for the signed-in user and redirects there. Returns
 * only on failure. `plan` is untrusted (server actions are public endpoints).
 */
export async function startCheckout(plan: unknown): Promise<Failure> {
  const parsed = parseCheckoutPlan(plan);
  if (!parsed) return { ok: false, error: "Unknown Plan." };
  // The demo user never gets a Stripe customer.
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const result = await checkoutUrlForCurrentUser(parsed);
  if (!result.ok) return result;
  redirect(result.url);
}

/** Opens the Stripe customer portal for a user that has a Stripe customer. */
export async function openBillingPortal(): Promise<Failure> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const result = await portalUrlForCurrentUser();
  if (!result.ok) return result;
  redirect(result.url);
}
