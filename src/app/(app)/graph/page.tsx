import type { Metadata } from "next";
import { GraphScreen } from "@/features/graph/graph-screen";
import { loadGraph } from "@/features/graph/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Graph" };

export default async function GraphPage() {
  const { supabase } = await requireUser();
  return <GraphScreen graph={await loadGraph(supabase)} />;
}
