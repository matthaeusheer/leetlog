import type { Metadata } from "next";
import { GraphView } from "@/features/graph/graph-view";
import { loadGraph } from "@/features/graph/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Graph" };

export default async function GraphPage() {
  const { supabase } = await requireUser();
  return <GraphView graph={await loadGraph(supabase)} />;
}
