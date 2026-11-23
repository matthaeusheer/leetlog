import "server-only";
import { headers } from "next/headers";
import { appOrigin, type CheckoutPlan } from "@/lib/billing/policy";
import { createCheckoutUrl, createPortalUrl, type ProfileStore } from "@/lib/billing/sessions";
import { createStripe } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWritableUser } from "@/lib/supabase/server";
import { captureError, track } from "@/lib/telemetry/server";

/** Profile access through the admin client: the Plan columns are not writable by users. */
function profileStore(): ProfileStore {
  const db = createAdminClient();
  return {
    async load(userId) {
      const { data, error } = await db
        .from("profiles")
        .select("plan, stripe_customer_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async claim(userId, customerId) {
      // Conditional update: only the first writer wins, so two concurrent first
      // purchases never leave a profile pointing at two customers.
      const { data, error } = await db
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("user_id", userId)
        .is("stripe_customer_id", null)
        .select("stripe_customer_id");
      if (error) throw error;
      if (data.length > 0) return customerId;
      const { data: current, error: readError } = await db
        .from("profiles")
        .select("stripe_customer_id")
        .eq("user_id", userId)
        .single();
      if (readError) throw readError;
      return current.stripe_customer_id ?? customerId;
    },
  };
}

async function origin() {
  const list = await headers();
  return appOrigin({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    vercelUrl: process.env.VERCEL_URL,
    host: list.get("x-forwarded-host") ?? list.get("host"),
    proto: list.get("x-forwarded-proto"),
    production: process.env.NODE_ENV === "production",
  });
}

function prices(): Record<CheckoutPlan, string> {
  const pro = process.env.STRIPE_PRICE_PRO;
  const lifetime = process.env.STRIPE_PRICE_LIFETIME;
  if (!pro || !lifetime) throw new Error("STRIPE_PRICE_PRO / STRIPE_PRICE_LIFETIME are not set");
  return { pro, lifetime };
}

/** The hosted Checkout (or portal) URL for the signed-in user, or an error message. */
export async function checkoutUrlForCurrentUser(plan: CheckoutPlan) {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { user } = writable;
  try {
    const result = await createCheckoutUrl(createStripe(), profileStore(), {
      userId: user.id,
      email: user.email,
      plan,
      origin: await origin(),
      prices: prices(),
    });
    if (result.ok) await track("checkout_started", { plan });
    return result;
  } catch (error) {
    console.error("checkout failed", error);
    await captureError(error, { source: "checkout" });
    return { ok: false as const, error: "Checkout is unavailable right now. Try again later." };
  }
}

export async function portalUrlForCurrentUser() {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { user } = writable;
  try {
    return await createPortalUrl(createStripe(), profileStore(), {
      userId: user.id,
      origin: await origin(),
    });
  } catch (error) {
    console.error("billing portal failed", error);
    await captureError(error, { source: "billing-portal" });
    return { ok: false as const, error: "Billing is unavailable right now. Try again later." };
  }
}
