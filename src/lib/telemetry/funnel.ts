type Plan = "free" | "pro" | "lifetime";
const RANK: Record<Plan, number> = { free: 0, pro: 1, lifetime: 2 };

/** Window in which a first sign-in counts as the sign-up. */
const NEW_ACCOUNT_MS = 60_000;

/** True when the auth account was created within the last minute. */
export function isNewAccount(createdAt: string | undefined, now: Date = new Date()): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  if (Number.isNaN(created)) return false;
  const age = now.getTime() - created;
  return age >= 0 && age < NEW_ACCOUNT_MS;
}

/** The Plan a profile update upgrades to, or null (no plan change, same Plan, downgrade). */
export function upgradedPlan(
  current: Plan,
  update: { plan?: Plan; [column: string]: unknown },
): "pro" | "lifetime" | null {
  const next = update.plan;
  if (!next || next === "free") return null;
  return RANK[next] > RANK[current] ? next : null;
}
