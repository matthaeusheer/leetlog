import { DEV_PERSONAS } from "@/lib/dev-personas";
import { normalizeEmail } from "./email";

export type SwitchDecision =
  | { ok: true }
  | { ok: false; reason: "not-admin" | "unknown-persona" | "no-password" };

/** Exactly one of the persona list's emails (case-insensitive); no other address qualifies. */
export function isPersonaEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return DEV_PERSONAS.some((p) => p.email === normalized);
}

/** Is this email listed in `ADMIN_EMAILS` (already parsed to lowercase)? */
export function isAdminEmail(email: string | null | undefined, adminEmails: string[]): boolean {
  const normalized = email?.trim().toLowerCase();
  return Boolean(normalized) && adminEmails.includes(normalized as string);
}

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
  if (!isAdminEmail(input.userEmail, input.adminEmails)) return { ok: false, reason: "not-admin" };
  if (!isPersonaEmail(input.personaEmail)) return { ok: false, reason: "unknown-persona" };
  if (!input.personaPassword) return { ok: false, reason: "no-password" };
  return { ok: true };
}
