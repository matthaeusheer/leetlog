import { DEV_PERSONAS } from "@/lib/dev-personas";

export type SwitchDecision =
  | { ok: true }
  | { ok: false; reason: "not-admin" | "unknown-persona" | "no-password" };

/**
 * May this signed-in user switch to this persona here? Only an email in `ADMIN_EMAILS`, to a
 * persona in the persona list, and only when `PERSONA_PASSWORD` is set.
 */
export function canSwitchToPersona(input: {
  userEmail: string | null | undefined;
  adminEmails: string[];
  personaEmail: string;
  personaPassword: string | undefined;
}): SwitchDecision {
  const user = input.userEmail?.trim().toLowerCase();
  if (!user || !input.adminEmails.includes(user)) return { ok: false, reason: "not-admin" };
  if (!DEV_PERSONAS.some((p) => p.email === input.personaEmail.trim().toLowerCase())) {
    return { ok: false, reason: "unknown-persona" };
  }
  if (!input.personaPassword) return { ok: false, reason: "no-password" };
  return { ok: true };
}
