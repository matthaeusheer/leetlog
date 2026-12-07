"use server";

import {
  ANNOTATION_KEYS,
  type AnnotationKey,
  annotationState,
  readAnnotations,
} from "@/lib/annotations";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWritableUser } from "@/lib/supabase/server";
import { viewerToday } from "@/lib/timezone";
import type { ActionResult } from "@/lib/types";

/**
 * Saves Maybe later or Don't show again for an Annotation, for every device. Users have no
 * write grant on `profiles`: the service role writes, filtered by the caller's id (ADR 0002).
 */
export async function chooseAnnotation(key: unknown, choice: unknown): Promise<ActionResult> {
  if (!ANNOTATION_KEYS.includes(key as AnnotationKey))
    return { ok: false, error: "Unknown offer." };
  if (choice !== "later" && choice !== "never") return { ok: false, error: "Unknown choice." };
  const user = await requireWritableUser({ redirectIfSignedOut: false });
  if (!user.ok) return { ok: false, error: user.error };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("annotations")
    .eq("user_id", user.user.id)
    .maybeSingle();
  if (error) throw error;
  const annotations = {
    ...readAnnotations(data?.annotations),
    [key as AnnotationKey]: annotationState(choice, await viewerToday()),
  };
  const { error: saveError } = await admin
    .from("profiles")
    .update({ annotations })
    .eq("user_id", user.user.id);
  if (saveError) throw saveError;
  return { ok: true, data: null };
}
