import "server-only";
import { createClient, sessionUserId } from "@/lib/supabase/server";

/**
 * The signed-in visitor's Plan (`free`, `pro`, `lifetime`), or null when signed out.
 * Read from the session's token and the user's own profile (RLS): one cheap query, only
 * when signed in. Only for what a public page shows or labels, never for access.
 */
export type UserPlan = "free" | "pro" | "lifetime";

const USER_PLANS: readonly string[] = ["free", "pro", "lifetime"] satisfies UserPlan[];

export async function sessionPlan(): Promise<UserPlan | null> {
  const userId = await sessionUserId();
  if (!userId) return null;
  const { data: profile } = await (await createClient())
    .from("profiles")
    .select("plan")
    .eq("user_id", userId)
    .maybeSingle();
  const plan = profile?.plan;
  return plan && USER_PLANS.includes(plan) ? (plan as UserPlan) : null;
}
