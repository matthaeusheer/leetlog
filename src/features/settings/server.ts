import "server-only";
import type { AvatarType } from "@/lib/settings/avatar-image";
import type { ProgressGoal } from "@/lib/settings/goal";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Settings writes. Users have no write grant on `profiles`, so these use the
 * service role, always filtered by the caller's own user id (ADR 0002).
 */

/** The Display Name lives in `profiles.username` (the column kept its name; see migration 20261225). */
export async function saveDisplayName(
  userId: string,
  displayName: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await createAdminClient()
    .from("profiles")
    .update({ username: displayName })
    .eq("user_id", userId);
  // The app already checked; a check-constraint failure here is the database's safety net.
  if (error?.code === "23514") return { ok: false, error: "Use letters, numbers and punctuation." };
  if (error) throw error;
  return { ok: true };
}

export async function saveGoal(userId: string, goal: ProgressGoal) {
  const { error } = await createAdminClient()
    .from("profiles")
    .update({ progress_goal: goal })
    .eq("user_id", userId);
  if (error) throw error;
}

export async function saveAvatar(userId: string, bytes: Uint8Array, type: AvatarType) {
  const { error } = await createAdminClient()
    .from("profiles")
    .update({
      avatar_data: Buffer.from(bytes).toString("base64"),
      avatar_type: type,
      avatar_updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (error) throw error;
}

export async function clearAvatar(userId: string) {
  const { error } = await createAdminClient()
    .from("profiles")
    .update({ avatar_data: null, avatar_type: null, avatar_updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) throw error;
}
