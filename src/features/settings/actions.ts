"use server";

import { revalidatePath } from "next/cache";
import { checkAvatarBytes, MAX_AVATAR_BYTES } from "@/lib/settings/avatar-image";
import { parseGoal } from "@/lib/settings/goal";
import { checkUsername } from "@/lib/settings/username";
import { requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { clearAvatar, saveAvatar, saveGoal, saveUsername } from "./server";

const UNAVAILABLE = "Settings are unavailable right now. Try again later.";

/** Every argument is untrusted: it is validated here, and the database checks it again. */
export async function updateUsername(input: unknown): Promise<ActionResult<{ username: string }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const checked = checkUsername(String(input ?? ""));
  if (!checked.ok) return checked;
  try {
    const saved = await saveUsername(writable.user.id, checked.value);
    if (!saved.ok) return saved;
  } catch (error) {
    console.error("username update failed", error);
    return { ok: false, error: UNAVAILABLE };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: { username: checked.value } };
}

export async function updateProgressGoal(input: unknown): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const goal = parseGoal(input);
  if (!goal) return { ok: false, error: "Choose one of the listed goals." };
  try {
    await saveGoal(writable.user.id, goal);
  } catch (error) {
    console.error("progress goal update failed", error);
    return { ok: false, error: UNAVAILABLE };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: null };
}

export async function uploadAvatar(form: FormData): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const file = form.get("avatar");
  if (!(file instanceof File)) return { ok: false, error: "Choose an image first." };
  // Check the size before reading it all into memory.
  if (file.size > MAX_AVATAR_BYTES)
    return { ok: false, error: "That image is too large. Try a smaller one." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkAvatarBytes(bytes);
  if (!checked.ok) return checked;
  try {
    await saveAvatar(writable.user.id, bytes, checked.type);
  } catch (error) {
    console.error("avatar upload failed", error);
    return { ok: false, error: UNAVAILABLE };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: null };
}

export async function removeAvatar(): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  try {
    await clearAvatar(writable.user.id);
  } catch (error) {
    console.error("avatar removal failed", error);
    return { ok: false, error: UNAVAILABLE };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: null };
}
