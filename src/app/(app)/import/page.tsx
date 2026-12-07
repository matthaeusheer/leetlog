import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ImportPage } from "@/features/import/import-page";
import { requireUser } from "@/lib/supabase/server";
import { toTint } from "@/lib/tints";

export const metadata: Metadata = { title: "Import" };

const DEV_BRIDGE_MODES = ["full", "reading", "signed-out"] as const;

export default async function Import({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { supabase, kind } = await requireUser();
  // The Demo is read-only: nothing to import into.
  if (kind === "demo") redirect("/");
  const [{ data: topics }, params] = await Promise.all([
    supabase.from("topics").select("name, hue"),
    searchParams,
  ]);
  const requested = DEV_BRIDGE_MODES.find((mode) => mode === params["dev-bridge"]) ?? null;
  return (
    <ImportPage
      topicTints={Object.fromEntries(
        (topics ?? []).map((topic) => [topic.name, toTint(topic.hue)]),
      )}
      devBridge={process.env.NEXT_PUBLIC_DEV_LOGIN === "true" ? requested : null}
    />
  );
}
