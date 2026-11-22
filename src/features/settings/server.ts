import "server-only";
import type { AvatarType } from "@/lib/settings/avatar-image";
import type { ProgressGoal } from "@/lib/settings/goal";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Settings writes. Users have no write grant on `profiles`, so these use the
 * service role, always filtered by the caller's own user id (ADR 0002).
 */

export async function saveUsername(
  userId: string,
  username: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await createAdminClient()
    .from("profiles")
    .update({ username })
    .eq("user_id", userId);
  if (error?.code === "23505") return { ok: false, error: "That username is taken." };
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
