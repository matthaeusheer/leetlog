import type { Metadata } from "next";
import { Suspense } from "react";
import { loadTrackerData } from "@/features/tracker/queries";
import { TrackerView } from "@/features/tracker/tracker-view";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tracker" };

export default async function TrackerPage() {
  const { supabase } = await requireUser();
  const data = await loadTrackerData(supabase);
  return (
    <Suspense>
      <TrackerView {...data} />
    </Suspense>
  );
}
