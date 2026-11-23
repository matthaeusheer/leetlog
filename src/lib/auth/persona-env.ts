import "server-only";
import { parseAllowlist } from "./allowlist";
import { canSwitchToPersona, isAdminEmail } from "./persona-switch";

/** `canSwitchToPersona` with this environment's `ADMIN_EMAILS` and `PERSONA_PASSWORD`. */
export function decideSwitch(userEmail: string | null | undefined, personaEmail: string) {
  return canSwitchToPersona({
    userEmail,
    adminEmails: parseAllowlist(process.env.ADMIN_EMAILS),
    personaEmail,
    personaPassword: process.env.PERSONA_PASSWORD,
  });
}

/** Does the switcher show for this user: an admin, in an environment with a persona password. */
export function isPersonaAdmin(userEmail: string | null | undefined): boolean {
  return (
    isAdminEmail(userEmail, parseAllowlist(process.env.ADMIN_EMAILS)) &&
    Boolean(process.env.PERSONA_PASSWORD)
  );
}

/** The password all personas have here; read it only after `decideSwitch` allowed. */
export function personaPassword(): string {
  return process.env.PERSONA_PASSWORD ?? "";
}
