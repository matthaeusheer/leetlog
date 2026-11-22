import type { Metadata } from "next";
import { Suspense } from "react";
import { loadTrackerData } from "@/features/tracker/queries";
import { TrackerView } from "@/features/tracker/tracker-view";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tracker" };

export default async function TrackerPage() {
  const { supabase, user } = await requireUser();
  const [data, { data: profile }] = await Promise.all([
    loadTrackerData(supabase),
    supabase.from("profiles").select("plan").eq("user_id", user.id).maybeSingle(),
  ]);
  return (
    <Suspense>
      <TrackerView {...data} userId={user.id} plan={profile?.plan ?? "free"} />
    </Suspense>
  );
}
